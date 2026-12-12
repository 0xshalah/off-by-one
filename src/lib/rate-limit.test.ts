import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./db";
import {
  attachProviderSid,
  countOutboundSince,
  lastOutboundForSession,
  lastOutboundForTarget,
  releaseOutboundCall,
  reserveOutboundCall,
  type OutboundRequest,
} from "./rate-limit";

const T0 = new Date("2026-01-01T00:00:00.000Z");

let db: Database.Database;

beforeEach(() => {
  db = openDatabase(":memory:");
});

afterEach(() => {
  db.close();
});

function request(overrides: Partial<OutboundRequest> = {}): OutboundRequest {
  return {
    sessionKey: "client:web_aaa111",
    identity: "web_aaa111",
    kind: "browser",
    judgeMode: true,
    now: T0,
    ...overrides,
  };
}

function at(offsetMs: number): Date {
  return new Date(T0.getTime() + offsetMs);
}

describe("reserveOutboundCall", () => {
  it("allows the first call, stores it and returns its id", () => {
    const decision = reserveOutboundCall(db, request());

    expect(decision.allowed).toBe(true);
    expect(typeof decision.id).toBe("number");
    expect(countOutboundSince(db, "1970-01-01T00:00:00.000Z")).toBe(1);
    expect(lastOutboundForSession(db, "client:web_aaa111")).toBe(T0.toISOString());
  });

  it("denies a second judge call inside the 60 second window", () => {
    expect(reserveOutboundCall(db, request()).allowed).toBe(true);

    const denied = reserveOutboundCall(db, request({ now: at(30_000) }));
    expect(denied.allowed).toBe(false);
    expect(denied.reason).toBe("session");
    expect(denied.retryAfterSeconds).toBe(30);
    expect(denied.id).toBeUndefined();
    expect(countOutboundSince(db, "1970-01-01T00:00:00.000Z")).toBe(1);

    const later = reserveOutboundCall(db, request({ now: at(60_000) }));
    expect(later.allowed).toBe(true);
  });

  it("limits public browser callbacks to one per hour", () => {
    const publicRequest = request({ judgeMode: false });
    expect(reserveOutboundCall(db, publicRequest).allowed).toBe(true);

    const denied = reserveOutboundCall(
      db,
      request({ judgeMode: false, now: at(3_599_000) }),
    );
    expect(denied.allowed).toBe(false);
    expect(denied.reason).toBe("session");
    expect(denied.retryAfterSeconds).toBe(1);

    const later = reserveOutboundCall(
      db,
      request({ judgeMode: false, now: at(3_600_000) }),
    );
    expect(later.allowed).toBe(true);
  });

  it("limits PSTN calls to one per target number per hour", () => {
    const target = "+15551234567";
    const first = reserveOutboundCall(
      db,
      request({
        sessionKey: "client:web_first1",
        identity: "web_first1",
        kind: "pstn",
        target,
        judgeMode: false,
      }),
    );
    expect(first.allowed).toBe(true);
    expect(lastOutboundForTarget(db, target)).toBe(T0.toISOString());

    const denied = reserveOutboundCall(
      db,
      request({
        sessionKey: "client:web_second2",
        identity: "web_second2",
        kind: "pstn",
        target,
        judgeMode: false,
        now: at(1_000),
      }),
    );
    expect(denied.allowed).toBe(false);
    expect(denied.reason).toBe("target");
    expect(denied.retryAfterSeconds).toBe(3_599);

    const differentTarget = reserveOutboundCall(
      db,
      request({
        sessionKey: "client:web_third3",
        identity: "web_third3",
        kind: "pstn",
        target: "+15559876543",
        judgeMode: false,
        now: at(1_000),
      }),
    );
    expect(differentTarget.allowed).toBe(true);
  });

  it("still applies the session window to PSTN calls", () => {
    const first = reserveOutboundCall(
      db,
      request({ kind: "pstn", target: "+15551234567", judgeMode: true }),
    );
    expect(first.allowed).toBe(true);

    const denied = reserveOutboundCall(
      db,
      request({
        kind: "pstn",
        target: "+15559876543",
        judgeMode: true,
        now: at(30_000),
      }),
    );
    expect(denied.allowed).toBe(false);
    expect(denied.reason).toBe("session");
  });

  it("enforces a rolling 20 call daily cap", () => {
    for (let index = 0; index < 20; index += 1) {
      const decision = reserveOutboundCall(
        db,
        request({
          sessionKey: `client:web_cap${index}`,
          identity: `web_cap${index}`,
        }),
      );
      expect(decision.allowed).toBe(true);
    }
    expect(countOutboundSince(db, T0.toISOString())).toBe(0);

    const denied = reserveOutboundCall(
      db,
      request({ sessionKey: "client:web_cap20", identity: "web_cap20" }),
    );
    expect(denied.allowed).toBe(false);
    expect(denied.reason).toBe("daily");
    expect(denied.retryAfterSeconds).toBe(86_400);
    expect(countOutboundSince(db, "1970-01-01T00:00:00.000Z")).toBe(20);
  });

  it("frees a daily slot once the oldest call rolls out of 24 hours", () => {
    for (let index = 0; index < 20; index += 1) {
      reserveOutboundCall(
        db,
        request({
          sessionKey: `client:web_roll${index}`,
          identity: `web_roll${index}`,
        }),
      );
    }

    const denied = reserveOutboundCall(
      db,
      request({
        sessionKey: "client:web_roll20",
        identity: "web_roll20",
        now: at(86_399_000),
      }),
    );
    expect(denied.allowed).toBe(false);
    expect(denied.reason).toBe("daily");
    expect(denied.retryAfterSeconds).toBe(1);

    const allowed = reserveOutboundCall(
      db,
      request({
        sessionKey: "client:web_roll20",
        identity: "web_roll20",
        now: at(86_400_000),
      }),
    );
    expect(allowed.allowed).toBe(true);
  });

  it("deletes the row when the provider call fails", () => {
    const decision = reserveOutboundCall(db, request());
    expect(decision.allowed).toBe(true);

    releaseOutboundCall(db, decision.id as number);
    expect(countOutboundSince(db, "1970-01-01T00:00:00.000Z")).toBe(0);
    expect(lastOutboundForSession(db, "client:web_aaa111")).toBeNull();

    const retry = reserveOutboundCall(db, request());
    expect(retry.allowed).toBe(true);
    expect(retry.id).not.toBe(decision.id);
  });

  it("honors the injected clock and reports the remaining window", () => {
    expect(reserveOutboundCall(db, request()).allowed).toBe(true);

    const denied = reserveOutboundCall(db, request({ now: at(59_500) }));
    expect(denied.allowed).toBe(false);
    expect(denied.reason).toBe("session");
    expect(denied.retryAfterSeconds).toBe(1);

    const allowed = reserveOutboundCall(db, request({ now: at(61_000) }));
    expect(allowed.allowed).toBe(true);
    expect(lastOutboundForSession(db, "client:web_aaa111")).toBe(
      at(61_000).toISOString(),
    );
  });

  it("counts only rows newer than the supplied instant", () => {
    expect(reserveOutboundCall(db, request()).allowed).toBe(true);
    expect(
      reserveOutboundCall(
        db,
        request({
          sessionKey: "client:web_bbb222",
          identity: "web_bbb222",
          now: at(30_000),
        }),
      ).allowed,
    ).toBe(true);

    expect(countOutboundSince(db, at(1_000).toISOString())).toBe(1);
    expect(countOutboundSince(db, at(29_000).toISOString())).toBe(1);
    expect(countOutboundSince(db, at(31_000).toISOString())).toBe(0);
  });

  it("attaches the provider SID to an existing reservation", () => {
    const decision = reserveOutboundCall(db, request());
    attachProviderSid(db, decision.id as number, "CA123");

    const row = db
      .prepare("SELECT provider_sid FROM outbound_calls WHERE id = ?")
      .get(decision.id as number) as { provider_sid: string } | undefined;
    expect(row?.provider_sid).toBe("CA123");
  });
});

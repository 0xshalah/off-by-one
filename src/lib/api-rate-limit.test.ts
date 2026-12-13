import { beforeEach, describe, expect, it } from "vitest";
import {
  checkApiRateLimit,
  enforceRateLimit,
  getClientIp,
  resetApiRateLimitsForTests,
} from "./api-rate-limit";

const WINDOW_MS = 60_000;
const T0 = 1_700_000_000_000;

function makeRequest(headers: Record<string, string> = {}): Request {
  return new Request("http://x/api/test", { headers });
}

function at(offsetMs: number): number {
  return T0 + offsetMs;
}

beforeEach(() => {
  resetApiRateLimitsForTests();
});

describe("checkApiRateLimit", () => {
  it("allows up to the limit and denies the next request with retry seconds", () => {
    const request = makeRequest({ "x-forwarded-for": "203.0.113.7" });

    const first = checkApiRateLimit({
      request,
      route: "/api/token",
      limit: 3,
      windowMs: WINDOW_MS,
      now: at(0),
    });
    expect(first).toEqual({ allowed: true, remaining: 2, retryAfterSeconds: 0 });

    const second = checkApiRateLimit({
      request,
      route: "/api/token",
      limit: 3,
      windowMs: WINDOW_MS,
      now: at(1_000),
    });
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(1);

    const third = checkApiRateLimit({
      request,
      route: "/api/token",
      limit: 3,
      windowMs: WINDOW_MS,
      now: at(2_000),
    });
    expect(third.allowed).toBe(true);
    expect(third.remaining).toBe(0);

    const denied = checkApiRateLimit({
      request,
      route: "/api/token",
      limit: 3,
      windowMs: WINDOW_MS,
      now: at(3_000),
    });
    expect(denied).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 57,
    });

    // A denied request does not consume a slot, so it stays denied.
    const stillDenied = checkApiRateLimit({
      request,
      route: "/api/token",
      limit: 3,
      windowMs: WINDOW_MS,
      now: at(3_000),
    });
    expect(stillDenied.allowed).toBe(false);
    expect(stillDenied.retryAfterSeconds).toBe(57);
  });

  it("rolls the window over once the oldest timestamp expires", () => {
    const request = makeRequest({ "x-real-ip": "198.51.100.9" });
    const input = { request, route: "/api/simulate", limit: 2, windowMs: WINDOW_MS };

    expect(checkApiRateLimit({ ...input, now: at(0) }).allowed).toBe(true);
    expect(checkApiRateLimit({ ...input, now: at(10_000) }).allowed).toBe(true);

    const denied = checkApiRateLimit({ ...input, now: at(59_999) });
    expect(denied.allowed).toBe(false);
    expect(denied.retryAfterSeconds).toBe(1);

    const rolled = checkApiRateLimit({ ...input, now: at(60_000) });
    expect(rolled.allowed).toBe(true);
    expect(rolled.remaining).toBe(0);

    // Once the 60 second timestamp expires too, both slots are free again.
    const fullyRolled = checkApiRateLimit({ ...input, now: at(120_001) });
    expect(fullyRolled.allowed).toBe(true);
    expect(fullyRolled.remaining).toBe(1);
  });
});

describe("bucket isolation", () => {
  it("separates buckets by IP", () => {
    const first = makeRequest({ "x-forwarded-for": "203.0.113.1" });
    const second = makeRequest({ "x-forwarded-for": "203.0.113.2" });

    expect(
      checkApiRateLimit({
        request: first,
        route: "/api/unlock",
        limit: 1,
        windowMs: WINDOW_MS,
        now: at(0),
      }).allowed,
    ).toBe(true);
    expect(
      checkApiRateLimit({
        request: first,
        route: "/api/unlock",
        limit: 1,
        windowMs: WINDOW_MS,
        now: at(1),
      }).allowed,
    ).toBe(false);
    expect(
      checkApiRateLimit({
        request: second,
        route: "/api/unlock",
        limit: 1,
        windowMs: WINDOW_MS,
        now: at(2),
      }).allowed,
    ).toBe(true);
  });

  it("separates buckets by session key", () => {
    const request = makeRequest({ "x-forwarded-for": "203.0.113.3" });

    expect(
      checkApiRateLimit({
        request,
        route: "/api/reset",
        sessionKey: "client:web_one",
        limit: 1,
        windowMs: WINDOW_MS,
        now: at(0),
      }).allowed,
    ).toBe(true);
    expect(
      checkApiRateLimit({
        request,
        route: "/api/reset",
        sessionKey: "client:web_one",
        limit: 1,
        windowMs: WINDOW_MS,
        now: at(1),
      }).allowed,
    ).toBe(false);
    expect(
      checkApiRateLimit({
        request,
        route: "/api/reset",
        sessionKey: "client:web_two",
        limit: 1,
        windowMs: WINDOW_MS,
        now: at(2),
      }).allowed,
    ).toBe(true);
  });

  it("separates buckets by route", () => {
    const request = makeRequest({ "x-forwarded-for": "203.0.113.4" });
    const sessionKey = "client:web_shared";

    expect(
      checkApiRateLimit({
        request,
        route: "/api/token",
        sessionKey,
        limit: 1,
        windowMs: WINDOW_MS,
        now: at(0),
      }).allowed,
    ).toBe(true);
    expect(
      checkApiRateLimit({
        request,
        route: "/api/token",
        sessionKey,
        limit: 1,
        windowMs: WINDOW_MS,
        now: at(1),
      }).allowed,
    ).toBe(false);
    expect(
      checkApiRateLimit({
        request,
        route: "/api/simulate",
        sessionKey,
        limit: 1,
        windowMs: WINDOW_MS,
        now: at(2),
      }).allowed,
    ).toBe(true);
  });

  it("shares one bucket on IP-only routes when no session is supplied", () => {
    const request = makeRequest({ "x-forwarded-for": "203.0.113.5" });

    expect(
      checkApiRateLimit({
        request,
        route: "/api/token",
        sessionKey: null,
        limit: 1,
        windowMs: WINDOW_MS,
        now: at(0),
      }).allowed,
    ).toBe(true);
    expect(
      checkApiRateLimit({
        request,
        route: "/api/token",
        sessionKey: null,
        limit: 1,
        windowMs: WINDOW_MS,
        now: at(1),
      }).allowed,
    ).toBe(false);
  });
});

describe("enforceRateLimit", () => {
  it("returns null when allowed and a 429 response when denied", async () => {
    const request = makeRequest({ "x-forwarded-for": "203.0.113.6" });
    const sessionKey = "client:web_enforced";

    const allowed = enforceRateLimit(
      request,
      "/api/reset",
      sessionKey,
      1,
      WINDOW_MS,
    );
    expect(allowed).toBeNull();

    const denied = enforceRateLimit(
      request,
      "/api/reset",
      sessionKey,
      1,
      WINDOW_MS,
    );
    expect(denied).not.toBeNull();

    const response = denied as Response;
    expect(response.status).toBe(429);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Content-Type")).toBe("application/json");

    const body = (await response.json()) as {
      error: string;
      retryAfterSeconds: number;
    };
    expect(body.error).toBe("RATE_LIMITED");
    expect(body.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(body.retryAfterSeconds).toBeLessThanOrEqual(60);
    expect(response.headers.get("Retry-After")).toBe(
      String(body.retryAfterSeconds),
    );

    // The response body must not leak the client IP.
    expect(JSON.stringify(body)).not.toContain("203.0.113.6");
  });
});

describe("resetApiRateLimitsForTests", () => {
  it("clears every bucket", () => {
    const request = makeRequest({ "x-forwarded-for": "203.0.113.8" });
    const input = {
      request,
      route: "/api/unlock",
      sessionKey: "client:web_reset",
      limit: 1,
      windowMs: WINDOW_MS,
      now: at(0),
    };

    expect(checkApiRateLimit(input).allowed).toBe(true);
    expect(checkApiRateLimit(input).allowed).toBe(false);

    resetApiRateLimitsForTests();

    expect(checkApiRateLimit(input).allowed).toBe(true);
  });
});

describe("getClientIp", () => {
  it("uses the first x-forwarded-for entry", () => {
    const request = makeRequest({
      "x-forwarded-for": "203.0.113.10, 10.0.0.1, 10.0.0.2",
    });
    expect(getClientIp(request)).toBe("203.0.113.10");
  });

  it("falls back to x-real-ip", () => {
    expect(getClientIp(makeRequest({ "x-real-ip": "198.51.100.20" }))).toBe(
      "198.51.100.20",
    );
  });

  it("falls back to local when no forwarding header exists", () => {
    expect(getClientIp(makeRequest())).toBe("local");
    expect(getClientIp(makeRequest({ "x-forwarded-for": "  " }))).toBe("local");
  });
});

import { describe, expect, it } from "vitest";
import type { SecurityAuditEvent } from "@/components/security/security.types";
import {
  ENFORCED_ENDPOINTS,
  buildSecurityAccessData,
  maskSecuritySessionKey,
  type BuildSecurityAccessArgs,
} from "./security-access";

const BROWSER_KEY = "client:web_1234abcd";
const PSTN_KEY = "+14155550892";

function makeArgs(
  overrides: Partial<BuildSecurityAccessArgs> = {},
): BuildSecurityAccessArgs {
  return {
    sessionKey: BROWSER_KEY,
    accessStatus: "ok",
    chapter: 4,
    trust: 68,
    lastTurn: '02:14 MIRA: "It is dated right around when he stopped."',
    callStateActive: true,
    callStateTimer: "02:14",
    auditLog: [],
    fallbackSessionKey: BROWSER_KEY,
    isPstn: false,
    maskedNumber: "client:web_****abcd",
    judgeAuthorized: true,
    cooldownSec: 0,
    ...overrides,
  };
}

const AUDIT_EVENT: SecurityAuditEvent = {
  id: "ev-1",
  time: "11:24:02",
  method: "GET",
  path: "/api/judge/session",
  status: 200,
  note: "200 OK (SIGNED SESSION COOKIE VERIFIED)",
};

describe("buildSecurityAccessData browser session", () => {
  it("reports a verified signed cookie and a browser session", () => {
    const data = buildSecurityAccessData(makeArgs());

    expect(data.sessionIntegrity.cookieStatus).toBe(
      "Signed HttpOnly [VERIFIED]",
    );
    expect(data.sessionIntegrity.csrfStatus).toBe("Same-Origin Fetch");
    expect(data.sessionIntegrity.sessionType).toBe("Browser Client");
    expect(data.sessionIntegrity.originStatus).toBe("ALLOWED");
    expect(data.sessionIntegrity.cryptoSummary).toBe(
      "HMAC-SHA256 // PSTN E.164 protected // zero-login",
    );
  });

  it("masks the browser key and prints the chapter", () => {
    const data = buildSecurityAccessData(makeArgs({ chapter: 2 }));

    expect(data.publicBrowserSession.sessionKey).toBe("client:web_****abcd");
    expect(data.publicBrowserSession.statusLine).toBe("CHAPTER 02");
    expect(data.publicBrowserSession.trustLine).toBe("MIRA TRUST: 68 / 100");
    expect(data.publicBrowserSession.lastTurn).toContain("MIRA");
  });

  it("marks PSTN inspection authorized when the judge is authorized", () => {
    const data = buildSecurityAccessData(
      makeArgs({ judgeAuthorized: true }),
    );

    expect(data.pstnInspection.authorized).toBe(true);
    expect(data.pstnInspection.statusCode).toBe(200);
    expect(data.pstnInspection.bearerTag).toBe("[SIGNED E.164 KEY]");
    expect(data.pstnInspection.restrictionMessage).toContain(
      "Judge Access Key verified",
    );
  });
});

describe("buildSecurityAccessData PSTN session", () => {
  it("hides the cookie and reports the PSTN session while locked", () => {
    const data = buildSecurityAccessData(
      makeArgs({
        sessionKey: PSTN_KEY,
        accessStatus: "locked",
        isPstn: true,
        maskedNumber: "+1 (415) ****-0892",
        judgeAuthorized: false,
        fallbackSessionKey: BROWSER_KEY,
      }),
    );

    expect(data.sessionIntegrity.cookieStatus).toBe("MISSING / LOCKED");
    expect(data.sessionIntegrity.sessionType).toBe("PSTN E.164");
    expect(data.publicBrowserSession.sessionKey).toBe("+1 (415) ****-0892");
    expect(data.publicBrowserSession.statusLine).toBe("PSTN SESSION");
    expect(data.pstnInspection.authorized).toBe(false);
    expect(data.pstnInspection.statusCode).toBe(403);
    expect(data.pstnInspection.fallbackSessionKey).toBe(BROWSER_KEY);
  });

  it("clears the cookie warning once judge access is granted", () => {
    const data = buildSecurityAccessData(
      makeArgs({
        sessionKey: PSTN_KEY,
        accessStatus: "ok",
        isPstn: true,
        maskedNumber: "+1 (415) ****-0892",
        judgeAuthorized: true,
      }),
    );

    expect(data.sessionIntegrity.cookieStatus).toBe(
      "Signed HttpOnly [VERIFIED]",
    );
    expect(data.pstnInspection.authorized).toBe(true);
    expect(data.pstnInspection.statusCode).toBe(200);
  });

  it("explains a missing session cookie for an unauthorized access state", () => {
    const data = buildSecurityAccessData(
      makeArgs({
        sessionKey: null,
        accessStatus: "unauthorized",
        judgeAuthorized: false,
        maskedNumber: "NO SESSION",
      }),
    );

    expect(data.sessionIntegrity.cookieStatus).toBe("MISSING / LOCKED");
    expect(data.pstnInspection.restrictionMessage).toContain(
      "signed session cookie is missing",
    );
  });
});

describe("maskSecuritySessionKey", () => {
  it("masks browser keys with the prefix and last four characters", () => {
    expect(maskSecuritySessionKey(BROWSER_KEY)).toBe("client:web_****abcd");
  });

  it("masks eleven digit E.164 keys", () => {
    expect(maskSecuritySessionKey(PSTN_KEY)).toBe("+1 (415) ****-0892");
  });

  it("masks ten digit keys without a country code", () => {
    expect(maskSecuritySessionKey("4155550892")).toBe("(415) ****-0892");
  });

  it("never returns the raw key for short or missing values", () => {
    expect(maskSecuritySessionKey(null)).toBe("NO SESSION");
    expect(maskSecuritySessionKey("abc")).toBe("****");
  });
});

describe("buildSecurityAccessData rate limit policy", () => {
  it("uses the real policy values without fake usage", () => {
    const data = buildSecurityAccessData(makeArgs());

    expect(data.rateLimit.tokenBucket.used).toBe(0);
    expect(data.rateLimit.tokenBucket.capacity).toBe(20);
    expect(data.rateLimit.tokenBucket.refillRate).toBe(
      "TOKEN 20/MIN // SIMULATE 30/MIN",
    );
    expect(data.rateLimit.tokenBucket.ipConcurrentLimit).toBe(
      "IN-MEMORY / SINGLE PROCESS",
    );
    expect(data.rateLimit.windowTotalSeconds).toBe(60);
    expect(data.rateLimit.statusCode).toBe(429);
    expect(data.rateLimit.active).toBe(false);
    expect(data.rateLimit.retryAfterSeconds).toBe(0);
    expect(data.rateLimit.endpoint).toBe("/api/simulate/turn");
  });

  it("uses the most recent audit event as the active endpoint", () => {
    const data = buildSecurityAccessData(
      makeArgs({ auditLog: [AUDIT_EVENT] }),
    );

    expect(data.rateLimit.endpoint).toBe("/api/judge/session");
  });

  it("activates the cooldown when retry seconds are positive", () => {
    const data = buildSecurityAccessData(makeArgs({ cooldownSec: 24 }));

    expect(data.rateLimit.active).toBe(true);
    expect(data.rateLimit.retryAfterSeconds).toBe(24);
    expect(data.rateLimit.endpoint).toBe("/api/simulate/turn");
  });
});

describe("buildSecurityAccessData audit and endpoints", () => {
  it("keeps an empty audit log empty", () => {
    const data = buildSecurityAccessData(makeArgs({ auditLog: [] }));

    expect(data.auditLog).toEqual([]);
  });

  it("passes real audit events through unchanged", () => {
    const data = buildSecurityAccessData(
      makeArgs({ auditLog: [AUDIT_EVENT] }),
    );

    expect(data.auditLog).toHaveLength(1);
    expect(data.auditLog[0]).toEqual(AUDIT_EVENT);
  });

  it("lists every enforced endpoint with a policy", () => {
    const data = buildSecurityAccessData(makeArgs());
    const paths = data.enforcedEndpoints.map((endpoint) => endpoint.path);

    expect(data.enforcedEndpoints).toHaveLength(ENFORCED_ENDPOINTS.length);
    expect(paths).toContain("/api/session/bootstrap");
    expect(paths).toContain("/api/judge/unlock");
    expect(paths).toContain("/twiml/voice");
    expect(paths).toContain("/twiml/after");
    expect(
      data.enforcedEndpoints.every((endpoint) => endpoint.policy.length > 0),
    ).toBe(true);
  });

  it("writes the footer disclosure lines", () => {
    const data = buildSecurityAccessData(makeArgs());

    expect(data.footer.left).toContain("NO AUDIO STORED");
    expect(data.footer.center).toContain("TRACK 2");
    expect(data.footer.right).toBe("Signed HttpOnly // rate limiter active");
  });
});

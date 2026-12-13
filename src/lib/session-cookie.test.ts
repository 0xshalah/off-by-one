import { NextResponse } from "next/server";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  JUDGE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  clearJudgeCookie,
  isBrowserSessionKey,
  isPstnSessionKey,
  readCookie,
  setJudgeCookie,
  setSessionCookie,
  signJudgeCookie,
  signSessionCookie,
  verifyJudgeCookie,
  verifySessionCookie,
} from "./session-cookie";

const SECRET = "test-cookie-secret";
const OTHER_SECRET = "different-cookie-secret";

let originalDatabasePath: string | undefined;
let originalMetricsPath: string | undefined;
let originalPublicBaseUrl: string | undefined;

beforeAll(() => {
  originalDatabasePath = process.env.DATABASE_PATH;
  originalMetricsPath = process.env.METRICS_PATH;
  originalPublicBaseUrl = process.env.PUBLIC_BASE_URL;
  process.env.DATABASE_PATH = ":memory:";
  process.env.METRICS_PATH = ":memory:";
});

afterEach(() => {
  if (originalPublicBaseUrl === undefined) {
    delete process.env.PUBLIC_BASE_URL;
  } else {
    process.env.PUBLIC_BASE_URL = originalPublicBaseUrl;
  }
});

afterAll(() => {
  if (originalDatabasePath === undefined) {
    delete process.env.DATABASE_PATH;
  } else {
    process.env.DATABASE_PATH = originalDatabasePath;
  }
  if (originalMetricsPath === undefined) {
    delete process.env.METRICS_PATH;
  } else {
    process.env.METRICS_PATH = originalMetricsPath;
  }
  if (originalPublicBaseUrl === undefined) {
    delete process.env.PUBLIC_BASE_URL;
  } else {
    process.env.PUBLIC_BASE_URL = originalPublicBaseUrl;
  }
});

function setCookieHeader(response: NextResponse): string {
  return response.headers.get("set-cookie") ?? "";
}

function valueOf(setCookie: string, name: string): string | null {
  const prefix = `${name}=`;
  const start = setCookie.indexOf(prefix);
  if (start === -1) return null;
  const rest = setCookie.slice(start + prefix.length);
  const end = rest.indexOf(";");
  return end === -1 ? rest : rest.slice(0, end);
}

describe("signed session cookies", () => {
  it("round trips a browser session key", () => {
    const key = "client:web_roundtrip";
    const token = signSessionCookie(key, SECRET);

    expect(token.split(".")).toHaveLength(2);
    expect(verifySessionCookie(token, SECRET)).toBe(key);
  });

  it("rejects a tampered signature and a tampered payload", () => {
    const token = signSessionCookie("client:web_tamper", SECRET);
    const [body, signature] = token.split(".");
    expect(body).toBeTruthy();
    expect(signature).toBeTruthy();

    const tamperedSignature = `${body}.${"A".repeat(signature?.length ?? 0)}`;
    expect(verifySessionCookie(tamperedSignature, SECRET)).toBeNull();

    const otherBody = Buffer.from(
      JSON.stringify({ k: "client:web_other", t: Date.now() }),
      "utf8",
    ).toString("base64url");
    expect(verifySessionCookie(`${otherBody}.${signature}`, SECRET)).toBeNull();
  });

  it("rejects a valid token signed with a different secret", () => {
    const token = signSessionCookie("client:web_wrong_secret", SECRET);
    expect(verifySessionCookie(token, OTHER_SECRET)).toBeNull();
  });

  it("rejects missing, malformed and empty values", () => {
    expect(verifySessionCookie(undefined, SECRET)).toBeNull();
    expect(verifySessionCookie("", SECRET)).toBeNull();
    expect(verifySessionCookie("not-a-token", SECRET)).toBeNull();
    expect(verifySessionCookie(`.${"A".repeat(43)}`, SECRET)).toBeNull();
  });

  it("does not accept a judge cookie as a session cookie", () => {
    const judge = signJudgeCookie(SECRET);
    expect(verifySessionCookie(judge, SECRET)).toBeNull();
  });
});

describe("signed judge cookies", () => {
  it("verifies only judge tokens signed with the same secret", () => {
    const judge = signJudgeCookie(SECRET);

    expect(verifyJudgeCookie(judge, SECRET)).toBe(true);
    expect(verifyJudgeCookie(judge, OTHER_SECRET)).toBe(false);
    expect(verifyJudgeCookie(undefined, SECRET)).toBe(false);
    expect(verifyJudgeCookie(signSessionCookie("client:web_judge", SECRET), SECRET)).toBe(
      false,
    );
  });
});

describe("key classification", () => {
  it("recognizes browser and PSTN keys", () => {
    expect(isBrowserSessionKey("client:web_abc123")).toBe(true);
    expect(isBrowserSessionKey("client:current")).toBe(false);
    expect(isBrowserSessionKey("+14155550123")).toBe(false);

    expect(isPstnSessionKey("+14155550123")).toBe(true);
    expect(isPstnSessionKey("+442071838750")).toBe(true);
    expect(isPstnSessionKey("14155550123")).toBe(false);
    expect(isPstnSessionKey("+04155550123")).toBe(false);
    expect(isPstnSessionKey("+1415")).toBe(false);
    expect(isPstnSessionKey("client:web_abc123")).toBe(false);
  });
});

describe("readCookie", () => {
  it("finds a named cookie among several and ignores prefixes", () => {
    const request = new Request("http://localhost/", {
      headers: {
        cookie: `other=1; ${SESSION_COOKIE_NAME}=abc.def; obo_session_extra=no`,
      },
    });

    expect(readCookie(request, SESSION_COOKIE_NAME)).toBe("abc.def");
    expect(readCookie(request, "obo_session_extra")).toBe("no");
    expect(readCookie(request, "missing")).toBeUndefined();
  });

  it("returns undefined when there is no cookie header", () => {
    const request = new Request("http://localhost/");
    expect(readCookie(request, SESSION_COOKIE_NAME)).toBeUndefined();
  });
});

describe("cookie attributes", () => {
  it("sets HttpOnly, SameSite=Lax, Path=/, Max-Age 30 days and no Secure on http", () => {
    process.env.PUBLIC_BASE_URL = "http://localhost:3100";
    const response = NextResponse.json({});
    setSessionCookie(response, "client:web_flags", SECRET);

    const header = setCookieHeader(response);
    expect(header).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(header).toContain("HttpOnly");
    expect(header.toLowerCase()).toContain("samesite=lax");
    expect(header).toContain("Path=/");
    expect(header).toContain("Max-Age=2592000");
    expect(header).not.toMatch(/;\s*Secure/i);
  });

  it("adds Secure when the public base URL is HTTPS", () => {
    process.env.PUBLIC_BASE_URL = "https://offbyone.example";
    const response = NextResponse.json({});
    setSessionCookie(response, "client:web_secure", SECRET);

    expect(setCookieHeader(response).toLowerCase()).toContain("secure");
  });

  it("uses the same secure detection for the judge cookie", () => {
    process.env.PUBLIC_BASE_URL = "http://localhost:3100";
    const response = NextResponse.json({});
    setJudgeCookie(response, SECRET);

    const header = setCookieHeader(response);
    expect(header).toContain(`${JUDGE_COOKIE_NAME}=`);
    expect(header).not.toMatch(/;\s*Secure/i);
  });

  it("clears the judge cookie with an expired empty value", () => {
    const response = NextResponse.json({});
    clearJudgeCookie(response);

    const header = setCookieHeader(response);
    expect(header).toContain(`${JUDGE_COOKIE_NAME}=;`);
    expect(header).toContain("Max-Age=0");
  });
});

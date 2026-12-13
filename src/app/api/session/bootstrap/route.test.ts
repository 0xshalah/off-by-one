import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  SESSION_COOKIE_NAME,
  signSessionCookie,
  verifySessionCookie,
} from "@/lib/session-cookie";
import { POST } from "./route";

const SECRET = "test-bootstrap-cookie-secret";

let originalDatabasePath: string | undefined;
let originalMetricsPath: string | undefined;
let originalCookieSecret: string | undefined;

beforeAll(() => {
  originalDatabasePath = process.env.DATABASE_PATH;
  originalMetricsPath = process.env.METRICS_PATH;
  originalCookieSecret = process.env.SESSION_COOKIE_SECRET;

  process.env.DATABASE_PATH = ":memory:";
  process.env.METRICS_PATH = ":memory:";
  process.env.SESSION_COOKIE_SECRET = SECRET;
});

afterAll(() => {
  restoreEnv("DATABASE_PATH", originalDatabasePath);
  restoreEnv("METRICS_PATH", originalMetricsPath);
  restoreEnv("SESSION_COOKIE_SECRET", originalCookieSecret);
});

function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}

function bootstrap(body?: unknown, cookie?: string): Request {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (cookie !== undefined) headers.cookie = cookie;

  return new Request("http://localhost/api/session/bootstrap", {
    method: "POST",
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function cookieValue(response: Response, name: string): string | null {
  const header = response.headers.get("set-cookie") ?? "";
  const prefix = `${name}=`;
  const start = header.indexOf(prefix);
  if (start === -1) return null;
  const rest = header.slice(start + prefix.length);
  const end = rest.indexOf(";");
  return end === -1 ? rest : rest.slice(0, end);
}

interface BootstrapBody {
  sessionKey: string;
}

describe("POST /api/session/bootstrap", () => {
  it("creates a browser key and signs it when no cookie is present", async () => {
    const response = await POST(bootstrap());
    const body = (await response.json()) as BootstrapBody;

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.sessionKey.startsWith("client:web_")).toBe(true);

    const cookie = cookieValue(response, SESSION_COOKIE_NAME);
    expect(cookie).toBeTruthy();
    expect(verifySessionCookie(cookie ?? undefined, SECRET)).toBe(body.sessionKey);
  });

  it("signs a provided browser key", async () => {
    const provided = "client:web_providedkey";
    const response = await POST(bootstrap({ sessionKey: provided }));
    const body = (await response.json()) as BootstrapBody;

    expect(response.status).toBe(200);
    expect(body.sessionKey).toBe(provided);
    expect(
      verifySessionCookie(
        cookieValue(response, SESSION_COOKIE_NAME) ?? undefined,
        SECRET,
      ),
    ).toBe(provided);
  });

  it("returns the existing cookie key without rotating it", async () => {
    const existing = "client:web_existingkey";
    const cookie = `${SESSION_COOKIE_NAME}=${signSessionCookie(existing, SECRET)}`;

    const response = await POST(
      bootstrap({ sessionKey: "client:web_otherkey" }, cookie),
    );
    const body = (await response.json()) as BootstrapBody;

    expect(response.status).toBe(200);
    expect(body.sessionKey).toBe(existing);
  });

  it("creates a fresh key instead of accepting a non-browser key", async () => {
    const response = await POST(bootstrap({ sessionKey: "+14155550123" }));
    const body = (await response.json()) as BootstrapBody;

    expect(response.status).toBe(200);
    expect(body.sessionKey).not.toBe("+14155550123");
    expect(body.sessionKey.startsWith("client:web_")).toBe(true);
  });

  it("returns 400 for malformed JSON and invalid key types", async () => {
    const malformed = await POST(
      new Request("http://localhost/api/session/bootstrap", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{ this is not json",
      }),
    );
    expect(malformed.status).toBe(400);

    const invalid = await POST(bootstrap({ sessionKey: 42 }));
    expect(invalid.status).toBe(400);
  });
});

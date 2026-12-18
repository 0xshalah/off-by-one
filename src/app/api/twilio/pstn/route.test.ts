import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET } from "./route";

const TOUCHED_ENV = [
  "TWILIO_ACCOUNT_SID",
  "TWILIO_AUTH_TOKEN",
  "TWILIO_API_KEY",
  "TWILIO_API_SECRET",
  "TWILIO_TWIML_APP_SID",
  "TWILIO_PHONE_NUMBER",
  "JUDGE_PIN",
  "DATABASE_PATH",
  "METRICS_PATH",
] as const;

type TouchedEnv = (typeof TOUCHED_ENV)[number];

const ORIGINAL_ENV = new Map<TouchedEnv, string | undefined>();
for (const name of TOUCHED_ENV) {
  ORIGINAL_ENV.set(name, process.env[name]);
}

const ACCOUNT_SID = "AC00000000000000000000000000000000";
const AUTH_TOKEN = "test_auth_token_value";
const API_KEY = "SK11111111111111111111111111111111";
const API_SECRET = "test_api_secret_value";
const APP_SID = "AP22222222222222222222222222222222";
const PHONE_NUMBER = "+14158920892";
const JUDGE_PIN = "8642";

function restoreEnv(): void {
  for (const name of TOUCHED_ENV) {
    const value = ORIGINAL_ENV.get(name);
    if (value === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = value;
    }
  }
}

function setMinimalTwilioEnv(): void {
  process.env.TWILIO_ACCOUNT_SID = ACCOUNT_SID;
  process.env.TWILIO_AUTH_TOKEN = AUTH_TOKEN;
  process.env.TWILIO_API_KEY = API_KEY;
  process.env.TWILIO_API_SECRET = API_SECRET;
  process.env.TWILIO_TWIML_APP_SID = APP_SID;
  process.env.TWILIO_PHONE_NUMBER = PHONE_NUMBER;
  process.env.JUDGE_PIN = JUDGE_PIN;
}

beforeEach(() => {
  for (const name of TOUCHED_ENV) {
    delete process.env[name];
  }
  // loadConfig ensures parent directories exist. Keep the test off disk.
  process.env.DATABASE_PATH = ":memory:";
  process.env.METRICS_PATH = ":memory:";
});

afterEach(() => {
  restoreEnv();
});

describe("GET /api/twilio/pstn", () => {
  it("returns unprovisioned when Twilio env is empty", async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const payload = (await response.json()) as Record<string, unknown>;
    expect(payload.status).toBe("unprovisioned");
    expect(Object.keys(payload)).toEqual(["status"]);
  });

  it("returns unprovisioned when credentials exist but the number is not E.164", async () => {
    setMinimalTwilioEnv();
    process.env.TWILIO_PHONE_NUMBER = "415-892-0892";

    const response = await GET();
    const payload = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(200);
    expect(payload.status).toBe("unprovisioned");
    expect(Object.keys(payload)).toEqual(["status"]);
  });

  it("returns unprovisioned when credentials are placeholders", async () => {
    setMinimalTwilioEnv();
    process.env.TWILIO_ACCOUNT_SID = "REPLACE_ME";
    process.env.TWILIO_API_KEY = "REPLACE_ME";
    process.env.TWILIO_TWIML_APP_SID = "REPLACE_ME";

    const response = await GET();
    const payload = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(200);
    expect(payload.status).toBe("unprovisioned");
    expect(Object.keys(payload)).toEqual(["status"]);
  });

  it("returns the provisioned number and display without leaking secrets", async () => {
    setMinimalTwilioEnv();

    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const text = await response.text();
    const payload = JSON.parse(text) as Record<string, unknown>;

    expect(payload.status).toBe("provisioned");
    expect(payload.number).toBe(PHONE_NUMBER);
    expect(payload.display).toBe("+1 (415) 892-0892");
    expect(Object.keys(payload).sort()).toEqual(["display", "number", "status"]);

    for (const secret of [
      ACCOUNT_SID,
      AUTH_TOKEN,
      API_KEY,
      API_SECRET,
      APP_SID,
      JUDGE_PIN,
    ]) {
      expect(text).not.toContain(secret);
    }
    expect(text).not.toContain("accountSid");
    expect(text).not.toContain("authToken");
    expect(text).not.toContain("apiSecret");
    expect(text).not.toContain("twimlAppSid");
  });
});

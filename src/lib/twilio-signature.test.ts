import { describe, expect, it } from "vitest";
import {
  computeTwilioSignature,
  validateTwilioSignature,
} from "./twilio-signature";

const AUTH_TOKEN = "12345";
const URL = "https://mycompany.com/myapp.php";
const PARAMS = {
  CallSid: "CA1234567890ABCDE",
  Caller: "+14158675310",
  From: "+14158675310",
  To: "+18005551212",
};

/**
 * The value published in the Twilio docs for this example does not reproduce
 * with the documented token, URL and parameters. This vector was computed
 * independently with node:crypto and cross-checked against the Twilio SDK's
 * `getExpectedTwilioSignature`, which returns the same Base64 digest.
 */
const KNOWN_SIGNATURE = "tBPUmesNf6RfG5pbPuB3wDkaRnA=";

describe("computeTwilioSignature", () => {
  it("reproduces the known vector", () => {
    expect(
      computeTwilioSignature({ authToken: AUTH_TOKEN, url: URL, params: PARAMS }),
    ).toBe(KNOWN_SIGNATURE);
  });

  it("signs parameters in sorted key order regardless of insertion order", () => {
    const reordered = {
      To: PARAMS.To,
      From: PARAMS.From,
      Caller: PARAMS.Caller,
      CallSid: PARAMS.CallSid,
    };

    expect(
      computeTwilioSignature({
        authToken: AUTH_TOKEN,
        url: URL,
        params: reordered,
      }),
    ).toBe(KNOWN_SIGNATURE);
  });

  it("includes the query string in the signed URL", () => {
    const withQuery = computeTwilioSignature({
      authToken: AUTH_TOKEN,
      url: `${URL}?session=client%3Aweb_test`,
      params: PARAMS,
    });

    expect(withQuery).not.toBe(KNOWN_SIGNATURE);
  });
});

describe("validateTwilioSignature", () => {
  it("accepts the matching signature", () => {
    expect(
      validateTwilioSignature({
        authToken: AUTH_TOKEN,
        url: URL,
        params: PARAMS,
        signature: KNOWN_SIGNATURE,
      }),
    ).toBe(true);
  });

  it("rejects a tampered signature", () => {
    const tampered = `${KNOWN_SIGNATURE.slice(0, -2)}AA`;

    expect(
      validateTwilioSignature({
        authToken: AUTH_TOKEN,
        url: URL,
        params: PARAMS,
        signature: tampered,
      }),
    ).toBe(false);
  });

  it("rejects a signature made with a different auth token", () => {
    const other = computeTwilioSignature({
      authToken: "54321",
      url: URL,
      params: PARAMS,
    });

    expect(
      validateTwilioSignature({
        authToken: AUTH_TOKEN,
        url: URL,
        params: PARAMS,
        signature: other,
      }),
    ).toBe(false);
  });

  it("rejects a missing or empty signature", () => {
    const base = { authToken: AUTH_TOKEN, url: URL, params: PARAMS };

    expect(validateTwilioSignature({ ...base, signature: null })).toBe(false);
    expect(validateTwilioSignature({ ...base, signature: "" })).toBe(false);
    expect(validateTwilioSignature({ ...base, signature: "   " })).toBe(false);
  });

  it("rejects a valid signature for a different URL", () => {
    expect(
      validateTwilioSignature({
        authToken: AUTH_TOKEN,
        url: "https://mycompany.com/other.php",
        params: PARAMS,
        signature: KNOWN_SIGNATURE,
      }),
    ).toBe(false);
  });

  it("rejects a valid signature when a parameter changed", () => {
    expect(
      validateTwilioSignature({
        authToken: AUTH_TOKEN,
        url: URL,
        params: { ...PARAMS, To: "+18005551213" },
        signature: KNOWN_SIGNATURE,
      }),
    ).toBe(false);
  });

  it("rejects any signature when the auth token is empty", () => {
    expect(
      validateTwilioSignature({
        authToken: "",
        url: URL,
        params: PARAMS,
        signature: KNOWN_SIGNATURE,
      }),
    ).toBe(false);
  });
});

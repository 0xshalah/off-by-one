import { describe, expect, it } from "vitest";
import { isAllowedTo, isWebClientFrom } from "./twilio-allowlist";

const DEFAULT_PREFIXES = ["+1", "+44", "+61", "+65", "+62"];
const OWN_NUMBER = "+14155550100";

function check(to: string | null, prefixes = DEFAULT_PREFIXES) {
  return isAllowedTo({
    to,
    ownNumber: OWN_NUMBER,
    allowedPrefixes: prefixes,
  });
}

describe("isAllowedTo", () => {
  it("allows browser client identities", () => {
    const decision = check("client:web_abc123");

    expect(decision.allowed).toBe(true);
    expect(decision.reason).toBe("client-identity");
  });

  it("allows the configured inbound number, formatted or not", () => {
    expect(check(OWN_NUMBER).allowed).toBe(true);
    expect(check("+1 415 555 0100").allowed).toBe(true);
    expect(check("+1-415-555-0100").allowed).toBe(true);
    expect(check(OWN_NUMBER).reason).toBe("own-number");
  });

  it("allows an allowed country prefix", () => {
    expect(check("+14155550123").allowed).toBe(true);
    expect(check("+14155550123").reason).toBe("allowed-prefix:+1");
    expect(check("+447911123456").allowed).toBe(true);
    expect(check("+61212345678").allowed).toBe(true);
    expect(check("+6591234567").allowed).toBe(true);
    expect(check("+628123456789").allowed).toBe(true);
  });

  it("denies a country prefix that is not on the list", () => {
    expect(check("+79161234567").allowed).toBe(false);
    expect(check("+79161234567").reason).toBe("prefix-not-allowed");
    expect(check("+33123456789").allowed).toBe(false);
    expect(check("+4915112345678").allowed).toBe(false);
  });

  it("denies sip, tel and non-numeric destinations", () => {
    expect(check("sip:alice@example.com").allowed).toBe(false);
    expect(check("tel:+14155550123").allowed).toBe(false);
    expect(check("4155550123").allowed).toBe(false);
    expect(check("*1234").allowed).toBe(false);
  });

  it("denies an empty destination", () => {
    expect(check(null).allowed).toBe(false);
    expect(check(null).reason).toBe("to-missing");
    expect(check("").allowed).toBe(false);
    expect(check("   ").allowed).toBe(false);
  });

  it("matches prefixes only after normalizing separators", () => {
    expect(check("+44 7911 123456").allowed).toBe(true);
    expect(check("+1 415-555-0123").allowed).toBe(true);
    expect(check("+1 415-555-0123", ["+1 415"]).allowed).toBe(false);
  });

  it("ignores malformed prefixes instead of allowing everything", () => {
    expect(check("+79161234567", ["1", "+", "+0", "abc"]).allowed).toBe(false);
  });

  it("uses the configured own number, not any number", () => {
    expect(check("+14155550101").allowed).toBe(true);
    expect(check("+14155550101", []).allowed).toBe(false);
  });
});

describe("isWebClientFrom", () => {
  it("recognizes only browser caller identities", () => {
    expect(isWebClientFrom("client:web_abc123")).toBe(true);
    expect(isWebClientFrom(" client:web_abc123 ")).toBe(true);
    expect(isWebClientFrom("client:web_")).toBe(false);
    expect(isWebClientFrom("client:other")).toBe(false);
    expect(isWebClientFrom("+14155550123")).toBe(false);
    expect(isWebClientFrom("")).toBe(false);
    expect(isWebClientFrom(null)).toBe(false);
  });
});

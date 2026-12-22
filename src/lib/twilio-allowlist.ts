/**
 * Destination allowlist for the `/twiml/voice` webhook.
 *
 * The route only serves TwiML; it never dials a number itself. Still, a forged
 * webhook could be used to create sessions or consume relay capacity, so the
 * `To` value is limited to browser identities, our own inbound number and a
 * configured set of E.164 country prefixes.
 */

export type ToDecision =
  | { allowed: true; reason: string }
  | { allowed: false; reason: string };

const CLIENT_PREFIX = "client:web_";

/** True for a browser Voice SDK caller identity such as `client:web_<uuid>`. */
export function isWebClientFrom(from: string | null): boolean {
  if (typeof from !== "string") return false;
  const trimmed = from.trim();
  return trimmed.startsWith(CLIENT_PREFIX) && trimmed.length > CLIENT_PREFIX.length;
}

/** Remove the separators Twilio may use when formatting an E.164 number. */
function normalizeNumber(value: string): string {
  return value.replace(/[\s-]/g, "");
}

export function isAllowedTo(args: {
  to: string | null;
  ownNumber: string;
  allowedPrefixes: string[];
}): ToDecision {
  const raw = typeof args.to === "string" ? args.to.trim() : "";
  if (!raw) return { allowed: false, reason: "to-missing" };

  // Browser (WebRTC) identities are not phone numbers and are always local.
  if (raw.startsWith(CLIENT_PREFIX)) {
    return { allowed: true, reason: "client-identity" };
  }

  const to = normalizeNumber(raw);
  if (!to.startsWith("+")) {
    // sip:, tel:, alphanumeric sender IDs and anything else.
    return { allowed: false, reason: "unsupported-destination" };
  }

  const own = normalizeNumber(args.ownNumber);
  if (own && to === own) {
    return { allowed: true, reason: "own-number" };
  }

  for (const prefix of args.allowedPrefixes) {
    const normalizedPrefix = normalizeNumber(prefix);
    if (/^\+[1-9]\d{0,2}$/.test(normalizedPrefix) && to.startsWith(normalizedPrefix)) {
      return { allowed: true, reason: `allowed-prefix:${normalizedPrefix}` };
    }
  }

  return { allowed: false, reason: "prefix-not-allowed" };
}

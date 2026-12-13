/**
 * Twilio webhook signature helpers.
 *
 * Twilio signs `X-Twilio-Signature` with HMAC-SHA1 over the exact public URL
 * followed by every POST parameter as `name + value`, with parameter names in
 * ascending order and no separators. The digest is Base64 encoded.
 *
 * The URL must be the one Twilio was configured with (`PUBLIC_BASE_URL`), not
 * the internal request host: a proxy or a local `localhost` request would
 * otherwise never validate.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

export interface TwilioSignatureInput {
  authToken: string;
  /** Exact public URL Twilio signed, including the query string. */
  url: string;
  params: Record<string, string>;
}

export interface TwilioSignatureValidation extends TwilioSignatureInput {
  signature: string | null;
}

export function computeTwilioSignature(args: TwilioSignatureInput): string {
  const payload = Object.keys(args.params)
    .sort()
    .reduce((acc, key) => `${acc}${key}${args.params[key] ?? ""}`, args.url);

  return createHmac("sha1", args.authToken)
    .update(Buffer.from(payload, "utf8"))
    .digest("base64");
}

export function validateTwilioSignature(
  args: TwilioSignatureValidation,
): boolean {
  // An empty token cannot authenticate anything, and an empty header is never
  // a valid signature. Both fail closed.
  if (!args.authToken) return false;
  if (typeof args.signature !== "string") return false;
  const provided = args.signature.trim();
  if (!provided) return false;

  const expected = computeTwilioSignature(args);
  const expectedBytes = Buffer.from(expected, "utf8");
  const providedBytes = Buffer.from(provided, "utf8");
  if (expectedBytes.length !== providedBytes.length) return false;
  return timingSafeEqual(expectedBytes, providedBytes);
}

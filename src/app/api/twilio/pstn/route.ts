/**
 * GET /api/twilio/pstn
 *
 * Public, read-only status for the optional PSTN dial-in line. The browser
 * dial-in modal uses this endpoint so the number is never hardcoded in client
 * code. Only the E.164 number and a readable display form leave this route.
 * Account SID, auth token, API key, API secret, TwiML app SID, and JUDGE_PIN
 * are never included in the response.
 */

import { isTwilioConfigured, loadConfig } from "../../../../lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const E164_PATTERN = /^\+[1-9]\d{7,14}$/;

type PstnStatusResponse =
  | { status: "unprovisioned" }
  | { status: "provisioned"; number: string; display: string };

function json(body: PstnStatusResponse): Response {
  return Response.json(body, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * Readable grouping for a public phone number. North American numbers get the
 * familiar +1 (NXX) NXX-XXXX form; everything else is grouped in threes so the
 * E.164 value is easier to read without pretending to know local conventions.
 */
function formatDisplay(number: string): string {
  const digits = number.slice(1);
  if (digits.length === 11 && digits.startsWith("1")) {
    return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  const groups = digits.match(/.{1,3}/g) ?? [digits];
  return `+${groups.join(" ")}`;
}

export async function GET(): Promise<Response> {
  let configured = false;
  let rawNumber = "";

  try {
    const config = loadConfig();
    configured = isTwilioConfigured();
    rawNumber = config.twilio.phoneNumber.trim();
  } catch {
    configured = false;
  }

  if (!configured || !E164_PATTERN.test(rawNumber)) {
    return json({ status: "unprovisioned" });
  }

  return json({
    status: "provisioned",
    number: rawNumber,
    display: formatDisplay(rawNumber),
  });
}

/**
 * POST /api/judge/callback
 *
 * Places the Judge callback to a browser Voice SDK identity or a PSTN number.
 * Body: { sessionKey: "client:web_<uuid>", mode?: "browser" | "pstn", to?: "+15551234567" }.
 *
 * Rate limits live in SQLite (`outbound_calls`) so they survive restarts and
 * apply across processes. See `src/lib/rate-limit.ts`.
 */

import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import twilio from "twilio";
import { isTwilioConfigured, loadConfig, publicBaseUrl } from "../../../../lib/config";
import { getDb } from "../../../../lib/db";
import {
  attachProviderSid,
  releaseOutboundCall,
  reserveOutboundCall,
} from "../../../../lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  sessionKey: z.string().min(1).max(200),
  mode: z.enum(["browser", "pstn"]).optional(),
  to: z.string().max(32).optional(),
});

const identityPattern = /^web_[A-Za-z0-9_-]{6,64}$/;
const e164Pattern = /^\+[1-9]\d{7,14}$/;

function json(body: unknown, status: number): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function pinMatches(supplied: string, expected: string): boolean {
  if (!supplied || !expected) return false;
  const given = Buffer.from(supplied, "utf8");
  const wanted = Buffer.from(expected, "utf8");
  if (given.length !== wanted.length) return false;
  return timingSafeEqual(given, wanted);
}

export async function POST(request: Request): Promise<Response> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success) return json({ error: "invalid_body" }, 400);

  const sessionKey = parsed.data.sessionKey.trim();
  const mode = parsed.data.mode ?? "browser";
  if (!sessionKey) return json({ error: "invalid_body" }, 400);

  const identity = sessionKey.startsWith("client:")
    ? sessionKey.slice("client:".length)
    : sessionKey;
  if (mode === "browser" && !identityPattern.test(identity)) {
    return json({ error: "invalid_identity" }, 400);
  }

  const to = parsed.data.to?.trim() ?? "";
  if (mode === "pstn" && !e164Pattern.test(to)) {
    return json({ error: "invalid_to" }, 400);
  }

  const config = loadConfig();
  const judgePin = config.judgePin;
  const suppliedPin = request.headers.get("x-judge-pin") ?? "";

  if (mode === "pstn" && !judgePin) {
    return json({ error: "pin_not_configured" }, 403);
  }

  const pinMatched = pinMatches(suppliedPin, judgePin);
  if (judgePin && !pinMatched) {
    return json({ error: "unauthorized" }, 401);
  }

  // Only a verified PIN unlocks the shorter judge window. The header alone is
  // not trusted, otherwise a public caller could self-declare judge mode.
  const judgeMode = pinMatched;

  let twilioReady = false;
  try {
    twilioReady = isTwilioConfigured();
  } catch {
    twilioReady = false;
  }

  const accountSid = config.twilio.accountSid;
  const authToken = config.twilio.authToken;
  const fromNumber = config.twilio.phoneNumber;

  if (!twilioReady || !accountSid || !authToken || !fromNumber) {
    return json({ error: "twilio_not_configured", simulation: true }, 501);
  }

  const db = getDb();
  const decision = reserveOutboundCall(db, {
    sessionKey,
    identity: identity || to,
    kind: mode,
    target: mode === "pstn" ? to : undefined,
    judgeMode,
  });

  if (!decision.allowed || !decision.id) {
    return json(
      {
        error: "rate_limited",
        reason: decision.reason ?? "session",
        retryAfterSeconds: decision.retryAfterSeconds ?? 60,
      },
      429,
    );
  }

  try {
    const client = twilio(accountSid, authToken);
    const call = await client.calls.create({
      to: mode === "pstn" ? to : `client:${identity}`,
      from: fromNumber,
      url: `${publicBaseUrl()}/twiml/voice?session=${encodeURIComponent(sessionKey)}`,
    });

    attachProviderSid(db, decision.id, call.sid);

    return json({ ok: true, sid: call.sid, mode }, 200);
  } catch {
    releaseOutboundCall(db, decision.id);
    return json({ error: "twilio_call_failed" }, 502);
  }
}

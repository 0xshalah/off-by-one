/**
 * GET /api/twilio/token?identity=web_<uuid>
 *
 * Mints a short-lived Twilio Voice access token for the browser leg. Returns
 * 501 with a simulation flag when Twilio credentials are absent so local mode
 * can fall back to the simulated call experience.
 */

import { z } from "zod";
import twilio from "twilio";
import { enforceRateLimit } from "../../../../lib/api-rate-limit";
import { authorizeSession } from "../../../../lib/auth-guard";
import { loadConfig, isTwilioConfigured } from "../../../../lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type UnknownRecord = Record<string, unknown>;

const identitySchema = z.object({
  identity: z.string().regex(/^web_[A-Za-z0-9_-]{6,64}$/),
});

function readConfig(): UnknownRecord {
  try {
    const cfg: unknown = loadConfig();
    return typeof cfg === "object" && cfg !== null ? (cfg as UnknownRecord) : {};
  } catch {
    return {};
  }
}

function setting(configNames: string[]): string {
  const cfg = readConfig();
  for (const name of configNames) {
    let current: unknown = cfg;
    for (const part of name.split(".")) {
      if (typeof current !== "object" || current === null) {
        current = undefined;
        break;
      }
      current = (current as UnknownRecord)[part];
    }
    if (typeof current === "string" && current.trim()) return current.trim();
  }
  return "";
}

function notConfigured(): Response {
  return Response.json(
    { error: "twilio_not_configured", simulation: true },
    { status: 501, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const parsed = identitySchema.safeParse({ identity: url.searchParams.get("identity") ?? "" });
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_identity" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const sessionKey = `client:${parsed.data.identity}`;
  const config = loadConfig();
  const auth = authorizeSession(
    request,
    sessionKey,
    config.sessionCookieSecret,
    config.judgeAccessKey,
  );
  if (!auth.ok) {
    return Response.json(auth.body, {
      status: auth.status,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const limited = enforceRateLimit(
    request,
    "/api/twilio/token",
    sessionKey,
    20,
    60_000,
  );
  if (limited) return limited;

  let twilioReady = false;
  try {
    twilioReady = isTwilioConfigured();
  } catch {
    twilioReady = false;
  }

  const accountSid = setting(["twilioAccountSid", "twilio.accountSid"]);
  const authToken = setting(["twilioAuthToken", "twilio.authToken"]);
  const apiKey = setting(["twilioApiKey", "twilio.apiKey"]) || accountSid;
  const apiSecret = setting(["twilioApiSecret", "twilio.apiSecret"]) || authToken;
  const appSid = setting([
    "twilioTwimlAppSid",
    "twilio.twimlAppSid",
    "twimlAppSid",
  ]);

  if (!twilioReady && (!accountSid || !authToken)) return notConfigured();
  if (!accountSid || !apiKey || !apiSecret) return notConfigured();

  try {
    const AccessToken = twilio.jwt.AccessToken;
    const VoiceGrant = AccessToken.VoiceGrant;
    const token = new AccessToken(accountSid, apiKey, apiSecret, {
      identity: parsed.data.identity,
      ttl: 3_600,
    });
    token.addGrant(
      new VoiceGrant({
        ...(appSid ? { outgoingApplicationSid: appSid } : {}),
        incomingAllow: true,
      }),
    );
    return Response.json(
      { token: token.toJwt(), identity: parsed.data.identity },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { error: "twilio_token_failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

/**
 * POST /twiml/after
 *
 * Fallback handoff after a dropped Conversation Relay connection or a TTS
 * provider failure. Switches to Google's default Conversation Relay voice so
 * an ElevenLabs outage does not end the call.
 *
 * When `TWILIO_AUTH_TOKEN` is set and `TWILIO_VALIDATE_SIGNATURE` is not 0,
 * the request must carry a valid `X-Twilio-Signature`. An invalid request is
 * rejected before a session is created or read.
 */

import { getOrCreateSession, getSession, recordEvent } from "../../../lib/db";
import {
  loadConfig,
  publicBaseUrl,
  relayWsUrl,
  type AppConfig,
} from "../../../lib/config";
import { validateTwilioSignature } from "../../../lib/twilio-signature";
import { resolveTtsVoice } from "../../../lib/twilio-voice";
import { openingLine } from "../../../server/prompts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function readConfig(): AppConfig | null {
  try {
    return loadConfig();
  } catch {
    return null;
  }
}

function setting(
  config: AppConfig | null,
  configNames: string[],
  fallback: string,
): string {
  if (!config) return fallback;
  const root: unknown = config;
  for (const name of configNames) {
    let current: unknown = root;
    for (const part of name.split(".")) {
      if (typeof current !== "object" || current === null) {
        current = undefined;
        break;
      }
      current = (current as Record<string, unknown>)[part];
    }
    if (typeof current === "string" && current.trim()) return current.trim();
  }
  return fallback;
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function fallbackWsUrl(sessionKey: string): string {
  const base = relayWsUrl();
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}session=${encodeURIComponent(sessionKey)}&fallback=1`;
}

interface RequestParams {
  /** Query and form values together, first value wins, for From lookups. */
  all: Record<string, string>;
  /** Form values only: Twilio signs these on top of the URL. */
  post: Record<string, string>;
}

/**
 * Merge query parameters and the form body, first value wins. The body is read
 * exactly once so the signature check and the `From` fallback agree.
 */
async function collectParams(
  request: Request,
  url: URL,
): Promise<RequestParams> {
  const all: Record<string, string> = {};
  for (const [key, value] of url.searchParams) {
    if (!(key in all)) all[key] = value;
  }
  const post: Record<string, string> = {};
  if (request.method !== "POST") return { all, post };
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("form")) return { all, post };
  try {
    const body = await request.formData();
    for (const [key, value] of body) {
      if (typeof value !== "string") continue;
      if (!(key in post)) post[key] = value;
      if (!(key in all)) all[key] = value;
    }
  } catch {
    // A malformed body leaves only the query parameters.
  }
  return { all, post };
}

function firstValue(
  params: Record<string, string>,
  names: string[],
): string | null {
  for (const name of names) {
    const value = params[name];
    if (typeof value === "string" && value.trim()) return value;
  }
  return null;
}

function invalidSignature(): Response {
  return new Response("Invalid Twilio signature.", {
    status: 403,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function buildTwiml(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const params = await collectParams(request, url);
  const config = readConfig();
  const authToken = config?.twilio.authToken ?? "";
  const signatureActive =
    Boolean(authToken) && config?.twilioValidateSignature !== false;

  let signatureValid: boolean | null = null;
  if (signatureActive) {
    const signedUrl = `${publicBaseUrl()}/twiml/after${url.search}`;
    const valid = validateTwilioSignature({
      authToken,
      url: signedUrl,
      params: params.post,
      signature: request.headers.get("x-twilio-signature"),
    });
    signatureValid = valid;
  }

  const diagnosticKey = (
    url.searchParams.get("session") ||
    firstValue(params.all, ["From", "from"]) ||
    ""
  ).slice(0, 200);
  if (diagnosticKey) {
    try {
      if (getSession(diagnosticKey)) {
        recordEvent(
          diagnosticKey,
          "twiml_after_hit",
          JSON.stringify({
            signatureActive,
            signatureValid,
            baseUrl: publicBaseUrl(),
            sessionStatus: firstValue(params.all, ["SessionStatus"]),
            errorCode: firstValue(params.all, ["ErrorCode"]),
            errorMessage:
              firstValue(params.all, ["ErrorMessage"])?.slice(0, 300) ?? null,
            callStatus: firstValue(params.all, ["CallStatus"]),
            callSid: firstValue(params.all, ["CallSid"]),
            sessionId: firstValue(params.all, ["SessionId"]),
            from: firstValue(params.all, ["From"]),
            to: firstValue(params.all, ["To"]),
          }),
        );
      }
    } catch {
      // diagnostics must never break TwiML
    }
  }

  if (signatureActive && signatureValid !== true) return invalidSignature();

  const from = firstValue(params.all, ["From", "from"]) ?? "";
  const sessionKey = (url.searchParams.get("session") || from || "client:web_fallback").slice(
    0,
    200,
  );
  const session = getOrCreateSession(sessionKey);

  const base = publicBaseUrl();
  const hints = "Off by One,Mira,Halvorsen,archivist,landline";
  const interruptSensitivity = session.activeConfig.interruptSensitivity || "low";
  const rawVoice = setting(
    config,
    ["fallbackVoice", "googleVoice", "twilio.fallbackVoice"],
    "",
  );
  const voice = resolveTtsVoice("Google", rawVoice);
  const greeting = openingLine(session.chapter);

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<Response>",
    `<Connect action="${xmlEscape(`${base}/twiml/after`)}">`,
    `<ConversationRelay applicationReconnect="true" dtmfDetection="false" hints="${xmlEscape(hints)}" interruptSensitivity="${xmlEscape(
      interruptSensitivity,
    )}" speechModel="nova-3-general" transcriptionProvider="Deepgram" ttsProvider="Google" url="${xmlEscape(
      fallbackWsUrl(sessionKey),
    )}" voice="${xmlEscape(voice)}" welcomeGreeting="${xmlEscape(greeting)}"/>`,
    "</Connect>",
    "</Response>",
  ].join("");

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  return buildTwiml(request);
}

export async function GET(request: Request): Promise<Response> {
  return buildTwiml(request);
}

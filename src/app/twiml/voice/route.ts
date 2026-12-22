/**
 * POST /twiml/voice
 *
 * Returns the operator pre-roll, a CC0 ringback, and the Conversation Relay
 * handoff for a chapter. GET is accepted for Twilio console smoke tests.
 *
 * When `TWILIO_AUTH_TOKEN` is set and `TWILIO_VALIDATE_SIGNATURE` is not 0,
 * the request must carry a valid `X-Twilio-Signature`. The `To` value is
 * checked against the allowlist. An outgoing Voice SDK call is identified by
 * `From=client:web_*`; it may omit `To` when its signature is valid. Any other
 * rejected call gets a spoken line and a hangup: no session is created and no
 * relay URL is handed back.
 */

import { getOrCreateSession, recordEvent } from "../../../lib/db";
import {
  loadConfig,
  publicBaseUrl,
  relayWsUrl,
  type AppConfig,
} from "../../../lib/config";
import {
  isAllowedTo,
  isWebClientFrom,
  type ToDecision,
} from "../../../lib/twilio-allowlist";
import { validateTwilioSignature } from "../../../lib/twilio-signature";
import {
  resolveTtsProvider,
  resolveTtsVoice,
} from "../../../lib/twilio-voice";
import { openingLine } from "../../../server/prompts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FALLBACK_ALLOWED_TO_PREFIXES = ["+1", "+44", "+61", "+65", "+62"];

const REJECTION_XML = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  "<Response>",
  '<Say voice="Polly.Matthew-Neural">This line cannot place that call.</Say>',
  "<Hangup/>",
  "</Response>",
].join("");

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

function wsUrl(sessionKey: string, tier: string): string {
  const base = relayWsUrl();
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}session=${encodeURIComponent(sessionKey)}&tier=${encodeURIComponent(tier)}`;
}

interface RequestParams {
  /** Query and form values together, first value wins, for To/From lookups. */
  all: Record<string, string>;
  /** Form values only: Twilio signs these on top of the URL. */
  post: Record<string, string>;
}

/**
 * Merge query parameters and the form body, first value wins. Query values
 * override body values, matching the old `From` behavior. The body is read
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

function rejectDestination(): Response {
  return new Response(REJECTION_XML, {
    status: 200,
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
      "Cache-Control": "no-store",
      "X-OffByOne-Rejected": "to-not-allowed",
    },
  });
}

function decideTo(
  to: string | null,
  from: string | null,
  config: AppConfig | null,
  signatureActive: boolean,
): ToDecision {
  if (!to) {
    // Accepting a missing value is only safe for local GET smoke tests, where
    // signature validation is skipped, or for a signature-valid outgoing Voice
    // SDK call. Outgoing client calls have From=client:web_* and no To unless
    // one is passed in device.connect params.
    if (!signatureActive) {
      return { allowed: true, reason: "validation-inactive" };
    }
    if (isWebClientFrom(from)) {
      return { allowed: true, reason: "client-outbound" };
    }
    return { allowed: false, reason: "to-missing" };
  }
  return isAllowedTo({
    to,
    ownNumber: config?.twilio.phoneNumber ?? "",
    allowedPrefixes:
      config?.twilioAllowedToPrefixes ?? FALLBACK_ALLOWED_TO_PREFIXES,
  });
}

async function buildTwiml(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const params = await collectParams(request, url);
  const config = readConfig();
  const authToken = config?.twilio.authToken ?? "";
  const signatureActive =
    Boolean(authToken) && config?.twilioValidateSignature !== false;

  if (signatureActive) {
    const signedUrl = `${publicBaseUrl()}/twiml/voice${url.search}`;
    const valid = validateTwilioSignature({
      authToken,
      url: signedUrl,
      params: params.post,
      signature: request.headers.get("x-twilio-signature"),
    });
    if (!valid) return invalidSignature();
  }

  const to = firstValue(params.all, ["To", "to"]);
  const from = firstValue(params.all, ["From", "from"]);
  const decision = decideTo(to, from, config, signatureActive);
  if (!decision.allowed) return rejectDestination();

  const fromValue = from ?? "";
  const sessionKey =
    url.searchParams.get("session") || fromValue || "client:web_fallback";
  const session = getOrCreateSession(sessionKey.slice(0, 200));

  const base = publicBaseUrl();
  const hints = "Off by One,Mira,Halvorsen,archivist,landline";
  const interruptSensitivity = session.activeConfig.interruptSensitivity || "low";
  const rawProvider = setting(
    config,
    ["ttsProvider", "twilio.ttsProvider"],
    session.activeConfig.ttsProvider || "ElevenLabs",
  );
  const ttsProvider = resolveTtsProvider(rawProvider);
  const rawVoice = setting(
    config,
    ["twilio.voiceId", "twilioVoiceId", "voiceId", "twilio.voice"],
    "",
  );
  const voice = resolveTtsVoice(ttsProvider, rawVoice);
  const tier = session.activeConfig.voiceTier || "standard";
  const greeting = openingLine(session.chapter);

  try {
    recordEvent(
      sessionKey.slice(0, 200),
      "twiml_voice",
      JSON.stringify({
        from,
        to,
        relay: wsUrl(sessionKey, tier),
        signatureActive,
        ttsProvider,
        voice,
        tier,
      }),
    );
  } catch {
    // diagnostics must never break TwiML
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<Response>",
    '<Say voice="Polly.Matthew-Neural">Off by One. AI voice experience. Live transcript enabled; no audio is stored.</Say>',
    `<Play>${xmlEscape(`${base}/audio/ringback-cc0.mp3`)}</Play>`,
    `<Connect action="${xmlEscape(`${base}/twiml/after`)}">`,
    `<ConversationRelay applicationReconnect="true" dtmfDetection="false" hints="${xmlEscape(hints)}" interruptSensitivity="${xmlEscape(
      interruptSensitivity,
    )}" speechModel="nova-3-general" transcriptionProvider="Deepgram" ttsProvider="${xmlEscape(
      ttsProvider,
    )}" url="${xmlEscape(wsUrl(sessionKey, tier))}" voice="${xmlEscape(
      voice,
    )}" welcomeGreeting="${xmlEscape(greeting)}"/>`,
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

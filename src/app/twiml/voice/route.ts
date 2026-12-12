/**
 * POST /twiml/voice
 *
 * Returns the operator pre-roll, a CC0 ringback, and the Conversation Relay
 * handoff for a chapter. GET is accepted for Twilio console smoke tests.
 */

import { getOrCreateSession } from "../../../lib/db";
import { loadConfig, publicBaseUrl, relayWsUrl } from "../../../lib/config";
import { openingLine } from "../../../server/prompts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type UnknownRecord = Record<string, unknown>;

function readConfig(): UnknownRecord {
  try {
    const cfg: unknown = loadConfig();
    return typeof cfg === "object" && cfg !== null ? (cfg as UnknownRecord) : {};
  } catch {
    return {};
  }
}

function setting(configNames: string[], fallback: string): string {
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

async function resolveFrom(request: Request, url: URL): Promise<string> {
  const fromQuery = url.searchParams.get("From") ?? url.searchParams.get("from");
  if (fromQuery) return fromQuery;
  if (request.method !== "POST") return "";
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("form")) return "";
  try {
    const body = await request.formData();
    const value = body.get("From");
    return typeof value === "string" ? value : "";
  } catch {
    return "";
  }
}

async function buildTwiml(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const from = await resolveFrom(request, url);
  const sessionKey =
    url.searchParams.get("session") || from || "client:web_fallback";
  const session = getOrCreateSession(sessionKey.slice(0, 200));

  const base = publicBaseUrl();
  const hints = "Off by One,Mira,Halvorsen,archivist,landline";
  const interruptSensitivity = session.activeConfig.interruptSensitivity || "low";
  const ttsProvider = setting(
    ["ttsProvider", "twilio.ttsProvider"],
    session.activeConfig.ttsProvider || "ElevenLabs",
  );
  const voice = setting(
    ["twilio.voiceId", "twilioVoiceId", "voiceId", "twilio.voice"],
    "Polly.Matthew-Neural",
  );
  const tier = session.activeConfig.voiceTier || "standard";
  const greeting = openingLine(session.chapter);

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<Response>",
    '<Say voice="Polly.Matthew-Neural">Off by One. AI voice experience. Live transcript enabled; no audio is stored.</Say>',
    `<Play>${xmlEscape(`${base}/audio/ringback-cc0.mp3`)}</Play>`,
    `<Connect action="${xmlEscape(`${base}/twiml/after`)}">`,
    `<ConversationRelay dtmfDetection="false" hints="${xmlEscape(hints)}" interruptSensitivity="${xmlEscape(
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

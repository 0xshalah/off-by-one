/**
 * POST /twiml/after
 *
 * Fallback handoff after a dropped Conversation Relay connection or a TTS
 * provider failure. Switches to Google Neural2 so an ElevenLabs outage does
 * not end the call.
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

function fallbackWsUrl(sessionKey: string): string {
  const base = relayWsUrl();
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}session=${encodeURIComponent(sessionKey)}&fallback=1`;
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
  const sessionKey = (url.searchParams.get("session") || from || "client:web_fallback").slice(
    0,
    200,
  );
  const session = getOrCreateSession(sessionKey);

  const base = publicBaseUrl();
  const hints = "Off by One,Mira,Halvorsen,archivist,landline";
  const interruptSensitivity = session.activeConfig.interruptSensitivity || "low";
  const voice = setting(
    ["fallbackVoice", "googleVoice", "twilio.fallbackVoice"],
    "Google.en-US-Neural2-F",
  );
  const greeting = openingLine(session.chapter);

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<Response>",
    `<Connect action="${xmlEscape(`${base}/twiml/after`)}">`,
    `<ConversationRelay dtmfDetection="false" hints="${xmlEscape(hints)}" interruptSensitivity="${xmlEscape(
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

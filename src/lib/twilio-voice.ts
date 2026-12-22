/**
 * Conversation Relay TTS provider and voice resolution.
 *
 * Twilio ends the call when `ttsProvider` and `voice` do not match (startup
 * TTS errors 64111 or 64112, or setup error 64101 before the WebSocket opens).
 * Placeholder values from the deploy template and voices from the wrong
 * provider must never reach TwiML. These helpers normalize the provider and
 * fall back to a documented default voice for that provider.
 */

export type ConversationTtsProvider = "ElevenLabs" | "Google" | "Amazon";

export const DEFAULT_ELEVENLABS_VOICE = "UgBBYS2sOqTuMpoF3BR0";
export const DEFAULT_GOOGLE_VOICE = "en-US-Chirp3-HD-Aoede";
export const DEFAULT_AMAZON_VOICE = "Joanna-Neural";

const PLACEHOLDER_PATTERN = /REPLACE_ME/i;

// ElevenLabs IDs are 20 alphanumeric characters, optionally followed by a
// model and tuning suffix, e.g. 21m00Tcm4TlvDq8ikWAM-v4-0.35_0.8.
const ELEVENLABS_VOICE_PATTERN = /^[A-Za-z0-9]{20}(?:-[A-Za-z0-9_.]+)*$/;
// Google Conversation Relay voices are locale-prefixed, e.g.
// en-US-Chirp3-HD-Aoede or en-US-Neural2-F.
const GOOGLE_VOICE_PATTERN = /^[A-Za-z]{2,3}-[A-Za-z0-9]{2,4}-[A-Za-z0-9-]+$/;
// Amazon voices use the engine suffix, e.g. Joanna-Neural.
const AMAZON_VOICE_PATTERN = /^[A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)+$/;

function usable(raw: string): string {
  const value = raw.trim();
  return value.length > 0 && !PLACEHOLDER_PATTERN.test(value) ? value : "";
}

export function resolveTtsProvider(raw: string): ConversationTtsProvider {
  const value = raw.trim().toLowerCase();
  if (value === "google") return "Google";
  if (value === "amazon") return "Amazon";
  if (value === "elevenlabs") return "ElevenLabs";
  return "ElevenLabs";
}

export function defaultVoiceForProvider(
  provider: ConversationTtsProvider,
): string {
  if (provider === "Google") return DEFAULT_GOOGLE_VOICE;
  if (provider === "Amazon") return DEFAULT_AMAZON_VOICE;
  return DEFAULT_ELEVENLABS_VOICE;
}

function isValidVoiceForProvider(
  value: string,
  provider: ConversationTtsProvider,
): boolean {
  // Dotted legacy <Say> names such as Polly.Matthew-Neural and
  // Google.en-US-Neural2-F are never valid Conversation Relay voices.
  if (/^(polly|google|amazon)\./i.test(value) || value.includes(".")) {
    return false;
  }
  if (/\s/.test(value)) return false;
  if (provider === "ElevenLabs") return ELEVENLABS_VOICE_PATTERN.test(value);
  if (provider === "Google") return GOOGLE_VOICE_PATTERN.test(value);
  return AMAZON_VOICE_PATTERN.test(value) && !/^[A-Za-z0-9]{20}$/.test(value);
}

export function resolveTtsVoice(
  provider: ConversationTtsProvider,
  raw: string,
): string {
  const value = usable(raw);
  if (!value) return defaultVoiceForProvider(provider);
  if (!isValidVoiceForProvider(value, provider)) {
    return defaultVoiceForProvider(provider);
  }
  return value;
}

/**
 * Conversation Relay TTS provider and voice resolution.
 *
 * Twilio ends the call when `ttsProvider` and `voice` do not match (startup
 * TTS errors 64111 or 64112). Placeholder values from the deploy template must
 * never reach TwiML. These helpers normalize the provider and fall back to a
 * documented default voice for that provider.
 */

export type ConversationTtsProvider = "ElevenLabs" | "Google" | "Amazon";

export const DEFAULT_ELEVENLABS_VOICE = "UgBBYS2sOqTuMpoF3BR0";
export const DEFAULT_GOOGLE_VOICE = "en-US-Chirp3-HD-Aoede";
export const DEFAULT_AMAZON_VOICE = "Joanna-Neural";

const PLACEHOLDER_PATTERN = /REPLACE_ME/i;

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

function looksLikeWrongProvider(value: string, provider: ConversationTtsProvider): boolean {
  // The legacy fallback used dotted Twilio <Say> names such as
  // Polly.Matthew-Neural and Google.en-US-Neural2-F. Conversation Relay
  // expects the provider-native voice ID, so reject those prefixes.
  if (/^(polly|google|amazon)\./i.test(value)) return true;
  if (provider === "ElevenLabs") {
    // ElevenLabs IDs are 20 alphanumeric characters plus an optional model and
    // settings suffix. Anything with a dot or whitespace is not a valid ID.
    return value.includes(".") || /\s/.test(value);
  }
  if (provider === "Google") {
    return value.includes(".");
  }
  return false;
}

export function resolveTtsVoice(
  provider: ConversationTtsProvider,
  raw: string,
): string {
  const value = usable(raw);
  if (!value) return defaultVoiceForProvider(provider);
  if (looksLikeWrongProvider(value, provider)) {
    return defaultVoiceForProvider(provider);
  }
  return value;
}

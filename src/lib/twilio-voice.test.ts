import { describe, expect, it } from "vitest";
import {
  DEFAULT_AMAZON_VOICE,
  DEFAULT_ELEVENLABS_VOICE,
  DEFAULT_GOOGLE_VOICE,
  resolveTtsProvider,
  resolveTtsVoice,
} from "./twilio-voice";

describe("resolveTtsProvider", () => {
  it("normalizes known providers and defaults to ElevenLabs", () => {
    expect(resolveTtsProvider("google")).toBe("Google");
    expect(resolveTtsProvider("Amazon")).toBe("Amazon");
    expect(resolveTtsProvider("elevenlabs")).toBe("ElevenLabs");
    expect(resolveTtsProvider("")).toBe("ElevenLabs");
    expect(resolveTtsProvider("REPLACE_ME")).toBe("ElevenLabs");
  });
});

describe("resolveTtsVoice", () => {
  it("uses provider defaults for missing or placeholder voices", () => {
    expect(resolveTtsVoice("ElevenLabs", "")).toBe(DEFAULT_ELEVENLABS_VOICE);
    expect(resolveTtsVoice("ElevenLabs", "REPLACE_ME")).toBe(
      DEFAULT_ELEVENLABS_VOICE,
    );
    expect(resolveTtsVoice("Google", "")).toBe(DEFAULT_GOOGLE_VOICE);
    expect(resolveTtsVoice("Amazon", "REPLACE_ME")).toBe(DEFAULT_AMAZON_VOICE);
  });

  it("rejects legacy dotted TwiML voices that Conversation Relay cannot use", () => {
    expect(resolveTtsVoice("ElevenLabs", "Polly.Matthew-Neural")).toBe(
      DEFAULT_ELEVENLABS_VOICE,
    );
    expect(resolveTtsVoice("ElevenLabs", "Google.en-US-Neural2-F")).toBe(
      DEFAULT_ELEVENLABS_VOICE,
    );
    expect(resolveTtsVoice("Google", "Google.en-US-Neural2-F")).toBe(
      DEFAULT_GOOGLE_VOICE,
    );
  });

  it("preserves valid provider-native voice ids", () => {
    expect(resolveTtsVoice("ElevenLabs", "21m00Tcm4TlvDq8ikWAM-v4")).toBe(
      "21m00Tcm4TlvDq8ikWAM-v4",
    );
    expect(resolveTtsVoice("Google", "en-US-Chirp3-HD-Aoede")).toBe(
      "en-US-Chirp3-HD-Aoede",
    );
    expect(resolveTtsVoice("Amazon", "Joanna-Neural")).toBe("Joanna-Neural");
  });
});

/**
 * Environment loading for Off by One.
 *
 * This is the only module allowed to read `process.env`. Every other module
 * receives configuration through the helpers exported here so the relay,
 * Next.js routes and scripts all agree on defaults.
 */

import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

export interface TwilioConfig {
  accountSid: string;
  authToken: string;
  apiKey: string;
  apiSecret: string;
  twimlAppSid: string;
  phoneNumber: string;
  voiceId: string;
}

export interface LlmConfig {
  tokenrouterApiKey: string;
  tokenrouterBaseUrl: string;
  tokenrouterModel: string;
  tokenrouterReasoningEffort: string;
  tokenrouterThinking: "enabled" | "disabled";
  geminiApiKey: string;
  geminiModel: string;
  openaiApiKey: string;
  openaiModel: string;
}

export interface AppConfig {
  publicBaseUrl: string;
  relayWsUrl: string;
  port: number;
  relayPort: number;
  databasePath: string;
  metricsPath: string;
  simulationMode: boolean;
  judgePin: string;
  /**
   * Shared secret for signing `obo_session` and `obo_judge` cookies.
   *
   * The fallback value is stable and public, so it is only useful for local
   * development. Set `SESSION_COOKIE_SECRET` in any deployed environment.
   */
  sessionCookieSecret: string;
  /**
   * Judge access key. `JUDGE_ACCESS_KEY` wins; `JUDGE_PIN` is the legacy name.
   * An empty value disables judge unlock.
   */
  judgeAccessKey: string;
  judgeModeParam: string;
  ttsProvider: string;
  sttProvider: string;
  /**
   * Validate `X-Twilio-Signature` on the TwiML webhooks. Defaults to true.
   * Validation still requires a non-empty `twilio.authToken`; without one the
   * routes accept unsigned local requests for development and tests.
   */
  twilioValidateSignature: boolean;
  /**
   * Normalized E.164 country prefixes accepted as the TwiML `To` value.
   * Always contains at least the five defaults.
   */
  twilioAllowedToPrefixes: string[];
  twilio: TwilioConfig;
  llm: LlmConfig;
}

const DEFAULT_PUBLIC_BASE_URL = "http://localhost:3000";
const DEFAULT_RELAY_WS_URL = "ws://localhost:8081";
const DEFAULT_DATABASE_PATH = "./data/off-by-one.db";
const DEFAULT_METRICS_PATH = "./data/metrics.jsonl";
const DEFAULT_TTS_PROVIDER = "ElevenLabs";
const DEFAULT_STT_PROVIDER = "Deepgram";
const DEFAULT_TOKENROUTER_BASE_URL = "https://api.tokenrouter.com/v1";
const DEFAULT_TOKENROUTER_MODEL = "deepseek/deepseek-v4.1-flash-1214-free";
const DEFAULT_TOKENROUTER_REASONING_EFFORT = "low";
const TOKENROUTER_REASONING_EFFORTS = new Set(["low", "high", "max"]);
const DEFAULT_TOKENROUTER_THINKING = "disabled";
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
const DEFAULT_SESSION_COOKIE_SECRET = "off-by-one-dev-cookie-secret";
const DEFAULT_TWILIO_ALLOWED_TO_PREFIXES = ["+1", "+44", "+61", "+65", "+62"];
/** A country calling prefix: `+` then one to three digits, no leading zero. */
const TWILIO_TO_PREFIX_PATTERN = /^\+[1-9]\d{0,2}$/;
const TWILIO_SID_PATTERN = /^(AC|SK|AP)[0-9a-fA-F]{32}$/;
const E164_PATTERN = /^\+[1-9]\d{7,14}$/;
const PLACEHOLDER_PATTERN = /REPLACE_ME/i;

function isPlaceholder(value: string): boolean {
  return PLACEHOLDER_PATTERN.test(value);
}

function isTwilioSecret(value: string): boolean {
  return value.length >= 16 && !isPlaceholder(value);
}

function env(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function parsePort(raw: string, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function trimTrailingSlash(value: string): string {
  return value.replace(/([^:])\/+$/, "$1");
}

function parseTokenrouterReasoningEffort(raw: string): string {
  const value = raw.trim().toLowerCase();
  return TOKENROUTER_REASONING_EFFORTS.has(value)
    ? value
    : DEFAULT_TOKENROUTER_REASONING_EFFORT;
}

function parseTokenrouterThinking(raw: string): "enabled" | "disabled" {
  return raw.trim().toLowerCase() === "enabled" ? "enabled" : "disabled";
}

function resolveStoragePath(raw: string, fallback: string): string {
  const candidate = raw || fallback;
  if (candidate === ":memory:") return candidate;
  return resolve(candidate);
}

function ensureParentDirectory(filePath: string): void {
  if (filePath === ":memory:") return;
  mkdirSync(dirname(filePath), { recursive: true });
}

function readTwilioConfig(): TwilioConfig {
  return {
    accountSid: env("TWILIO_ACCOUNT_SID"),
    authToken: env("TWILIO_AUTH_TOKEN"),
    apiKey: env("TWILIO_API_KEY"),
    apiSecret: env("TWILIO_API_SECRET"),
    twimlAppSid: env("TWILIO_TWIML_APP_SID"),
    phoneNumber: env("TWILIO_PHONE_NUMBER"),
    voiceId: env("TWILIO_VOICE_ID"),
  };
}

function readLlmConfig(): LlmConfig {
  return {
    tokenrouterApiKey: env("TOKENROUTER_API_KEY"),
    tokenrouterBaseUrl: trimTrailingSlash(
      env("TOKENROUTER_BASE_URL") || DEFAULT_TOKENROUTER_BASE_URL,
    ),
    tokenrouterModel: env("TOKENROUTER_MODEL") || DEFAULT_TOKENROUTER_MODEL,
    tokenrouterReasoningEffort: parseTokenrouterReasoningEffort(
      env("TOKENROUTER_REASONING_EFFORT"),
    ),
    tokenrouterThinking: parseTokenrouterThinking(env("TOKENROUTER_THINKING")),
    geminiApiKey: env("GEMINI_API_KEY"),
    geminiModel: env("GEMINI_MODEL") || DEFAULT_GEMINI_MODEL,
    openaiApiKey: env("OPENAI_API_KEY"),
    openaiModel: env("OPENAI_MODEL") || DEFAULT_OPENAI_MODEL,
  };
}

function parseTwilioAllowedToPrefixes(raw: string): string[] {
  if (!raw) return [...DEFAULT_TWILIO_ALLOWED_TO_PREFIXES];
  const parsed = raw
    .split(",")
    .map((value) => value.trim())
    .filter((value) => TWILIO_TO_PREFIX_PATTERN.test(value));
  if (parsed.length === 0) return [...DEFAULT_TWILIO_ALLOWED_TO_PREFIXES];
  return Array.from(new Set(parsed));
}

export function loadConfig(): AppConfig {
  const databasePath = resolveStoragePath(env("DATABASE_PATH"), DEFAULT_DATABASE_PATH);
  const metricsPath = resolveStoragePath(env("METRICS_PATH"), DEFAULT_METRICS_PATH);

  ensureParentDirectory(databasePath);
  ensureParentDirectory(metricsPath);

  return {
    publicBaseUrl: publicBaseUrl(),
    relayWsUrl: relayWsUrl(),
    port: parsePort(env("PORT"), 3000),
    relayPort: parsePort(env("RELAY_PORT"), 8081),
    databasePath,
    metricsPath,
    simulationMode: env("SIMULATION_MODE") !== "0",
    judgePin: env("JUDGE_PIN"),
    sessionCookieSecret:
      env("SESSION_COOKIE_SECRET") || DEFAULT_SESSION_COOKIE_SECRET,
    judgeAccessKey: env("JUDGE_ACCESS_KEY") || env("JUDGE_PIN"),
    judgeModeParam: env("NEXT_PUBLIC_JUDGE_MODE_PARAM") || "judge",
    ttsProvider: env("TTS_PROVIDER") || DEFAULT_TTS_PROVIDER,
    sttProvider: env("STT_PROVIDER") || DEFAULT_STT_PROVIDER,
    twilioValidateSignature: env("TWILIO_VALIDATE_SIGNATURE") !== "0",
    twilioAllowedToPrefixes: parseTwilioAllowedToPrefixes(
      env("TWILIO_ALLOWED_TO_PREFIXES"),
    ),
    twilio: readTwilioConfig(),
    llm: readLlmConfig(),
  };
}

export function publicBaseUrl(): string {
  return trimTrailingSlash(env("PUBLIC_BASE_URL") || DEFAULT_PUBLIC_BASE_URL);
}

export function relayWsUrl(): string {
  return trimTrailingSlash(env("RELAY_WS_URL") || DEFAULT_RELAY_WS_URL);
}

export function isSimulationMode(): boolean {
  return env("SIMULATION_MODE") !== "0";
}

export function isTwilioConfigured(): boolean {
  const twilio = readTwilioConfig();
  return Boolean(
    TWILIO_SID_PATTERN.test(twilio.accountSid) &&
      twilio.accountSid.startsWith("AC") &&
      isTwilioSecret(twilio.authToken) &&
      TWILIO_SID_PATTERN.test(twilio.apiKey) &&
      twilio.apiKey.startsWith("SK") &&
      isTwilioSecret(twilio.apiSecret) &&
      TWILIO_SID_PATTERN.test(twilio.twimlAppSid) &&
      twilio.twimlAppSid.startsWith("AP") &&
      E164_PATTERN.test(twilio.phoneNumber),
  );
}

export function isLlmConfigured(): boolean {
  const llm = readLlmConfig();
  return Boolean(
    llm.tokenrouterApiKey || llm.geminiApiKey || llm.openaiApiKey,
  );
}

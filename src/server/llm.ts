/**
 * Streaming LLM adapter for the Off by One relay.
 *
 * Primary provider when configured: tokenrouter (OpenAI-compatible REST, SSE).
 * Fallback chain: Gemini 3.5 Flash-Lite (REST, SSE), then OpenAI gpt-4o-mini.
 * Last resort: a deterministic in-character mock so the whole experience
 * still works with no provider credentials (SIMULATION_MODE=1).
 *
 * No SDKs and no key logging. AbortSignal is honoured on every request.
 */

import { CHAPTER_TITLES, type ChapterNumber, type LlmProviderName } from "../lib/types";
import { loadConfig } from "../lib/config";

export interface LlmMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ProviderOutcome {
  provider: string;
  outcome: "success" | "empty" | "error" | "fallback";
  message?: string;
}

export interface StreamArgs {
  system: string;
  messages: LlmMessage[];
  signal?: AbortSignal;
  maxTokens?: number;
  onProviderEvent?: (event: ProviderOutcome) => void;
}

type UnknownRecord = Record<string, unknown>;

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";
const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
const TTFT_TIMEOUT_MS = 2_000;
const DEFAULT_TOKENROUTER_BASE_URL = "https://api.tokenrouter.com/v1";
const DEFAULT_TOKENROUTER_MODEL = "deepseek/deepseek-v4.1-flash-1214-free";
const DEFAULT_TOKENROUTER_REASONING_EFFORT = "low";
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Config is the source of truth for provider keys and models. It is read on
 * each call so tests and the standalone relay can change the environment
 * without reloading modules. A throw is treated as "not configured".
 */
function readConfig(): UnknownRecord {
  try {
    const cfg: unknown = loadConfig();
    return isRecord(cfg) ? cfg : {};
  } catch {
    return {};
  }
}

function lookupPath(source: UnknownRecord, path: string): string {
  let current: unknown = source;
  for (const part of path.split(".")) {
    if (!isRecord(current)) return "";
    current = current[part];
  }
  return typeof current === "string" ? current.trim() : "";
}

function setting(configNames: string[]): string {
  const cfg = readConfig();
  for (const name of configNames) {
    const value = lookupPath(cfg, name);
    if (value) return value;
  }
  return "";
}

function tokenrouterKey(): string {
  return setting([
    "tokenrouterApiKey",
    "tokenrouterKey",
    "llm.tokenrouterApiKey",
    "providers.tokenrouterApiKey",
  ]);
}

function tokenrouterBaseUrl(): string {
  const raw =
    setting([
      "tokenrouterBaseUrl",
      "llm.tokenrouterBaseUrl",
      "providers.tokenrouterBaseUrl",
    ]) || DEFAULT_TOKENROUTER_BASE_URL;
  return raw.replace(/\/+$/, "");
}

function tokenrouterModel(): string {
  return (
    setting([
      "tokenrouterModel",
      "llm.tokenrouterModel",
      "providers.tokenrouterModel",
    ]) || DEFAULT_TOKENROUTER_MODEL
  );
}

function tokenrouterReasoningEffort(): string {
  return (
    setting([
      "tokenrouterReasoningEffort",
      "llm.tokenrouterReasoningEffort",
      "providers.tokenrouterReasoningEffort",
    ]) || DEFAULT_TOKENROUTER_REASONING_EFFORT
  );
}

function tokenrouterThinking(): "enabled" | "disabled" {
  const raw =
    setting([
      "tokenrouterThinking",
      "llm.tokenrouterThinking",
      "providers.tokenrouterThinking",
    ]).toLowerCase() || "disabled";
  return raw === "enabled" ? "enabled" : "disabled";
}

function geminiKey(): string {
  return setting(["geminiApiKey", "geminiKey", "llm.geminiApiKey", "providers.geminiApiKey"]);
}

function openaiKey(): string {
  return setting(["openaiApiKey", "openaiKey", "llm.openaiApiKey", "providers.openaiApiKey"]);
}

function geminiModel(): string {
  return setting(["geminiModel", "llm.geminiModel", "providers.geminiModel"]) || DEFAULT_GEMINI_MODEL;
}

function openaiModel(): string {
  return setting(["openaiModel", "llm.openaiModel", "providers.openaiModel"]) || DEFAULT_OPENAI_MODEL;
}

export function llmMode(): LlmProviderName {
  if (tokenrouterKey()) return "tokenrouter";
  if (geminiKey()) return "gemini";
  if (openaiKey()) return "openai";
  return "mock";
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    const error = new Error("aborted");
    error.name = "AbortError";
    throw error;
  }
}

/** WebSocket chunks are 3 to 12 characters so Twilio starts speaking fast. */
const CHUNK_PATTERN = [7, 4, 11, 6, 9, 3, 12, 5, 8, 10];

function chunkText(text: string): string[] {
  const chunks: string[] = [];
  let cursor = 0;
  let patternIndex = 0;
  while (cursor < text.length) {
    const size = CHUNK_PATTERN[patternIndex % CHUNK_PATTERN.length];
    chunks.push(text.slice(cursor, cursor + size));
    cursor += size;
    patternIndex += 1;
  }
  return chunks;
}

function chapterFromSystem(system: string): { number: ChapterNumber; title: string } {
  const numeric = system.match(/chapter\s*([1-5])/i);
  const lowered = system.toLowerCase();
  if (numeric) {
    const number = Number(numeric[1]) as ChapterNumber;
    return { number, title: CHAPTER_TITLES[number] };
  }
  for (const key of Object.keys(CHAPTER_TITLES) as unknown as ChapterNumber[]) {
    const title = CHAPTER_TITLES[key];
    if (lowered.includes(title.toLowerCase())) return { number: key, title };
  }
  return { number: 1, title: CHAPTER_TITLES[1] };
}

function latestCallerLine(messages: LlmMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message.role === "user" && message.content.trim()) {
      return message.content.trim().replace(/\s+/g, " ");
    }
  }
  return "";
}

function mockLine(args: StreamArgs): string {
  const chapter = chapterFromSystem(args.system);
  const caller = latestCallerLine(args.messages);
  const snippet = caller.length > 54 ? `${caller.slice(0, 51).trimEnd()}...` : caller;
  const quoted = snippet ? `You said, "${snippet}".` : "You are still on the line.";
  const lines: Record<ChapterNumber, string> = {
    1: `${quoted} Suspicion is a fair place to start. Go on.`,
    2: `${quoted} Curiosity got me to redial, so keep going.`,
    3: `${quoted} The favor is simple: tell me what you actually think.`,
    4: `${quoted} Trouble is at the door, so say the short version.`,
    5: `${quoted} Resolution is closer than it sounds. Tell me the rest.`,
  };
  return lines[chapter.number] ?? `${quoted} ${chapter.title}. Go on.`;
}

async function* mockStream(args: StreamArgs): AsyncGenerator<string> {
  const line = mockLine(args);
  for (const chunk of chunkText(line)) {
    throwIfAborted(args.signal);
    yield chunk;
  }
}

interface GeminiCandidate {
  content?: { parts?: Array<{ text?: string; thought?: boolean }> };
}

interface GeminiResponse {
  candidates?: GeminiCandidate[];
}

function geminiText(payload: GeminiResponse): string {
  const candidate = payload.candidates?.[0];
  const parts = candidate?.content?.parts ?? [];
  return parts
    .filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("");
}

async function* readSseData(response: Response): AsyncGenerator<string> {
  if (!response.body) return;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline = buffer.indexOf("\n");
      while (newline >= 0) {
        const raw = buffer.slice(0, newline).replace(/\r$/, "");
        buffer = buffer.slice(newline + 1);
        if (raw.startsWith("data:")) {
          const data = raw.slice(5).trim();
          if (data) yield data;
        }
        newline = buffer.indexOf("\n");
      }
    }
    buffer += decoder.decode();
    const tail = buffer.trim();
    if (tail.startsWith("data:")) {
      const data = tail.slice(5).trim();
      if (data) yield data;
    }
  } finally {
    reader.releaseLock();
  }
}

function geminiBody(system: string, messages: LlmMessage[], maxTokens: number) {
  return {
    systemInstruction: { parts: [{ text: system }] },
    contents: messages.map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }],
    })),
    generationConfig: {
      temperature: 0.85,
      topP: 0.95,
      maxOutputTokens: maxTokens,
    },
    safetySettings: [
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
      { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
      { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_ONLY_HIGH" },
      { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" },
    ],
  };
}

async function* geminiStream(args: StreamArgs, key: string): AsyncGenerator<string> {
  const controller = new AbortController();
  const forwardAbort = () => controller.abort();
  args.signal?.addEventListener("abort", forwardAbort);
  let firstTokenTimer: NodeJS.Timeout | null = setTimeout(() => controller.abort(), TTFT_TIMEOUT_MS);
  let received = false;

  try {
    const url = `${GEMINI_BASE}/models/${geminiModel()}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(geminiBody(args.system, args.messages, args.maxTokens ?? 220)),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`gemini_http_${response.status}`);

    for await (const data of readSseData(response)) {
      if (args.signal?.aborted) {
        const error = new Error("aborted");
        error.name = "AbortError";
        throw error;
      }
      let payload: GeminiResponse;
      try {
        payload = JSON.parse(data) as GeminiResponse;
      } catch {
        continue;
      }
      const text = geminiText(payload);
      if (!text) continue;
      if (!received) {
        received = true;
        if (firstTokenTimer) clearTimeout(firstTokenTimer);
        firstTokenTimer = null;
      }
      yield text;
    }
    if (!received) throw new Error("gemini_empty");
  } finally {
    if (firstTokenTimer) clearTimeout(firstTokenTimer);
    args.signal?.removeEventListener("abort", forwardAbort);
  }
}

interface OpenAiChunk {
  choices?: Array<{ delta?: { content?: string } }>;
}

interface ChatRequestOptions {
  reasoningEffort?: string;
  thinking?: "enabled" | "disabled";
}

async function* openAiCompatibleStream(
  args: StreamArgs,
  key: string,
  url: string,
  model: string,
  label: string,
  options: ChatRequestOptions = {},
): AsyncGenerator<string> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model,
      stream: true,
      temperature: 0.85,
      max_tokens: args.maxTokens ?? 220,
      ...(options.thinking
        ? { thinking: { type: options.thinking } }
        : {}),
      ...(options.reasoningEffort && options.thinking !== "disabled"
        ? { reasoning_effort: options.reasoningEffort }
        : {}),
      messages: [
        { role: "system", content: args.system },
        ...args.messages.map((message) => ({ role: message.role, content: message.content })),
      ],
    }),
    signal: args.signal,
  });
  if (!response.ok) throw new Error(`${label}_http_${response.status}`);

  for await (const data of readSseData(response)) {
    if (data === "[DONE]") return;
    let payload: OpenAiChunk;
    try {
      payload = JSON.parse(data) as OpenAiChunk;
    } catch {
      continue;
    }
    const text = payload.choices?.[0]?.delta?.content;
    if (text) yield text;
  }
}

async function* tokenrouterStream(args: StreamArgs, key: string): AsyncGenerator<string> {
  const url = `${tokenrouterBaseUrl()}/chat/completions`;
  const model = tokenrouterModel();
  const thinking = /deepseek/i.test(model) ? tokenrouterThinking() : undefined;
  const reasoningEffort =
    thinking === "disabled" ? undefined : tokenrouterReasoningEffort();
  yield* openAiCompatibleStream(
    args,
    key,
    url,
    model,
    "tokenrouter",
    { reasoningEffort, thinking },
  );
}

async function* openaiStream(args: StreamArgs, key: string): AsyncGenerator<string> {
  yield* openAiCompatibleStream(
    args,
    key,
    OPENAI_URL,
    openaiModel(),
    "openai",
  );
}

export async function* streamMiraReply(args: StreamArgs): AsyncGenerator<string> {
  throwIfAborted(args.signal);

  const attempts: Array<{
    label: string;
    key: string;
    run: (input: StreamArgs, key: string) => AsyncGenerator<string>;
  }> = [];

  const trKey = tokenrouterKey();
  if (trKey) {
    attempts.push({
      label: "tokenrouter",
      key: trKey,
      run: (input, key) => tokenrouterStream(input, key),
    });
  }

  const gKey = geminiKey();
  if (gKey) {
    attempts.push({
      label: "gemini",
      key: gKey,
      run: (input, key) => geminiStream(input, key),
    });
  }

  const oKey = openaiKey();
  if (oKey) {
    attempts.push({
      label: "openai",
      key: oKey,
      run: (input, key) => openaiStream(input, key),
    });
  }

  for (const attempt of attempts) {
    if (args.signal?.aborted) return;
    let yielded = false;
    try {
      for await (const chunk of attempt.run(args, attempt.key)) {
        yielded = true;
        yield chunk;
      }
      if (yielded) {
        args.onProviderEvent?.({ provider: attempt.label, outcome: "success" });
        return;
      }
      args.onProviderEvent?.({ provider: attempt.label, outcome: "empty" });
    } catch (error) {
      if (args.signal?.aborted) return;
      args.onProviderEvent?.({
        provider: attempt.label,
        outcome: "error",
        message: error instanceof Error ? error.message : "unknown_error",
      });
      // Never restart the reply after audio has started. Only an empty or
      // failed first attempt is allowed to fall through.
      if (yielded) return;
    }
  }

  if (args.signal?.aborted) return;
  args.onProviderEvent?.({ provider: "mock", outcome: "fallback" });
  yield* mockStream(args);
}

function stripCodeFences(raw: string): string {
  let text = raw.trim();
  text = text.replace(/^```(?:json)?\s*/i, "");
  text = text.replace(/\s*```$/i, "");
  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    text = text.slice(firstBrace, lastBrace + 1);
  }
  return text.trim();
}

function parseJson<T>(raw: string): T {
  const cleaned = stripCodeFences(raw);
  if (!cleaned) throw new Error("empty_json");
  return JSON.parse(cleaned) as T;
}

async function geminiJson<T>(args: { system: string; user: string; signal?: AbortSignal }, key: string): Promise<T> {
  const url = `${GEMINI_BASE}/models/${geminiModel()}:generateContent?key=${encodeURIComponent(key)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: args.system }] },
      contents: [{ role: "user", parts: [{ text: args.user }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 900,
        responseMimeType: "application/json",
      },
      safetySettings: [
        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
        { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
        { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_ONLY_HIGH" },
        { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" },
      ],
    }),
    signal: args.signal,
  });
  if (!response.ok) throw new Error(`gemini_json_http_${response.status}`);
  const payload = (await response.json()) as GeminiResponse;
  const text = geminiText(payload);
  if (!text) throw new Error("gemini_json_empty");
  return parseJson<T>(text);
}

async function openAiCompatibleJson<T>(
  args: { system: string; user: string; signal?: AbortSignal },
  key: string,
  url: string,
  model: string,
  label: string,
  withResponseFormat: boolean,
  options: ChatRequestOptions = {},
): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 900,
      ...(withResponseFormat ? { response_format: { type: "json_object" } } : {}),
      ...(options.thinking
        ? { thinking: { type: options.thinking } }
        : {}),
      ...(options.reasoningEffort && options.thinking !== "disabled"
        ? { reasoning_effort: options.reasoningEffort }
        : {}),
      messages: [
        { role: "system", content: args.system },
        { role: "user", content: args.user },
      ],
    }),
    signal: args.signal,
  });
  if (!response.ok) throw new Error(`${label}_json_http_${response.status}`);
  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = payload.choices?.[0]?.message?.content ?? "";
  return parseJson<T>(text);
}

async function tokenrouterJson<T>(
  args: { system: string; user: string; signal?: AbortSignal },
  key: string,
): Promise<T> {
  const url = `${tokenrouterBaseUrl()}/chat/completions`;
  const model = tokenrouterModel();
  const thinking = /deepseek/i.test(model) ? tokenrouterThinking() : undefined;
  const reasoningEffort =
    thinking === "disabled" ? undefined : tokenrouterReasoningEffort();
  return openAiCompatibleJson<T>(
    args,
    key,
    url,
    model,
    "tokenrouter",
    false,
    { reasoningEffort, thinking },
  );
}

async function openaiJson<T>(args: { system: string; user: string; signal?: AbortSignal }, key: string): Promise<T> {
  return openAiCompatibleJson<T>(
    args,
    key,
    OPENAI_URL,
    openaiModel(),
    "openai",
    true,
  );
}

export async function completeJson<T>(args: {
  system: string;
  user: string;
  signal?: AbortSignal;
}): Promise<T> {
  throwIfAborted(args.signal);

  const trKey = tokenrouterKey();
  if (trKey) {
    try {
      return await tokenrouterJson<T>(args, trKey);
    } catch (error) {
      if (args.signal?.aborted) throw error;
    }
  }

  const primaryKey = geminiKey();
  if (primaryKey) {
    try {
      return await geminiJson<T>(args, primaryKey);
    } catch (error) {
      if (args.signal?.aborted) throw error;
    }
  }

  const fallbackKey = openaiKey();
  if (fallbackKey) {
    return openaiJson<T>(args, fallbackKey);
  }

  throw new Error("llm_not_configured");
}

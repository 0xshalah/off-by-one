/**
 * Provider adapter tests for src/server/llm.ts.
 *
 * What is real: the adapter itself, its SSE line buffering, JSON fence
 * stripping, timeout timer and abort wiring, plus real timers so the
 * 2-second first-token fallback is exercised for real.
 *
 * What is simulated: every network call. `fetch` is replaced with a stub that
 * returns hand-built `Response` objects backed by in-memory `ReadableStream`s.
 * No API keys are real, no request leaves the process, and no socket is opened.
 * Provider keys are cleared and restored around every test so nothing leaks.
 *
 * ASCII only. No em dashes, no en dashes, no smart quotes.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { completeJson, llmMode, streamMiraReply } from "./llm";

type FetchHandler = (
  url: string,
  init?: RequestInit,
) => Response | Promise<Response>;

interface FetchCall {
  url: string;
  init?: RequestInit;
}

const MANAGED_KEYS = [
  "TOKENROUTER_API_KEY",
  "TOKENROUTER_BASE_URL",
  "TOKENROUTER_MODEL",
  "TOKENROUTER_REASONING_EFFORT",
  "TOKENROUTER_THINKING",
  "GEMINI_API_KEY",
  "OPENAI_API_KEY",
  "GEMINI_MODEL",
  "OPENAI_MODEL",
  "DATABASE_PATH",
  "METRICS_PATH",
] as const;

let savedEnv: Record<string, string | undefined> = {};

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

/** Replace the global fetch and record every call for URL assertions. */
function stubFetch(handler: FetchHandler): { calls: FetchCall[]; fetchMock: ReturnType<typeof vi.fn> } {
  const calls: FetchCall[] = [];
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = urlOf(input);
    calls.push({ url, init });
    return Promise.resolve(handler(url, init));
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

/** Build an SSE response whose body is a real ReadableStream of the chunks. */
function sseResponse(chunks: string[], status = 200): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, {
    status,
    headers: { "content-type": "text/event-stream" },
  });
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function abortError(): Error {
  const error = new Error("aborted");
  error.name = "AbortError";
  return error;
}

async function collect(stream: AsyncGenerator<string>): Promise<string[]> {
  const chunks: string[] = [];
  for await (const chunk of stream) chunks.push(chunk);
  return chunks;
}

const SYSTEM = "You are Mira Halvorsen. CURRENT CHAPTER: 1 of 5. Suspicion.";

const MESSAGES = [
  { role: "assistant" as const, content: "Wait. You are not Martin from the probate office, are you?" },
  { role: "user" as const, content: "Testing chunks please." },
];

beforeEach(() => {
  savedEnv = {};
  for (const key of MANAGED_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
  // Keep loadConfig from creating real storage directories during tests.
  process.env.DATABASE_PATH = ":memory:";
  process.env.METRICS_PATH = ":memory:";
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const key of MANAGED_KEYS) {
    const value = savedEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("streamMiraReply in mock mode", () => {
  it("reports mock mode and yields 3 to 12 character chunks of an in-character line", async () => {
    const { fetchMock } = stubFetch(() => {
      throw new Error("network must not be used in mock mode");
    });

    expect(llmMode()).toBe("mock");

    const chunks = await collect(streamMiraReply({ system: SYSTEM, messages: MESSAGES }));
    const text = chunks.join("");

    expect(chunks.length).toBeGreaterThan(0);
    for (const chunk of chunks) {
      expect(chunk.length).toBeGreaterThanOrEqual(3);
      expect(chunk.length).toBeLessThanOrEqual(12);
    }

    expect(text).toContain("Testing chunks please.");
    expect(text).toMatch(/You said, "Testing chunks please\."/);
    expect(text).toContain("Suspicion");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("streamMiraReply with Gemini", () => {
  it("parses Gemini SSE text and sends the model, systemInstruction and contents", async () => {
    process.env.GEMINI_API_KEY = "test";
    process.env.GEMINI_MODEL = "gemini-test-model";

    const { calls } = stubFetch((url, init) => {
      expect(url).toContain("streamGenerateContent");
      expect(url).toContain("gemini-test-model");
      expect(url).toContain("alt=sse");

      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(body.systemInstruction).toBeTruthy();
      expect(body.contents).toBeInstanceOf(Array);
      expect(body.generationConfig).toBeTruthy();

      return sseResponse([
        'data: {"candidates":[{"content":{"parts":[{"text":"Hello"}]}}]}\n',
        "data: [DONE]\n",
      ]);
    });

    const chunks = await collect(streamMiraReply({ system: SYSTEM, messages: MESSAGES }));

    expect(chunks.join("")).toBe("Hello");
    expect(calls).toHaveLength(1);
    expect(llmMode()).toBe("gemini");
  });

  it("reassembles an SSE event that is split across transport chunks", async () => {
    process.env.GEMINI_API_KEY = "test";

    stubFetch(() =>
      sseResponse([
        'data: {"candidates":[{"content":{"parts":[{"text":"Hel',
        'lo"}]}}]}\n',
        "data: [DONE]\n",
      ]),
    );

    const chunks = await collect(streamMiraReply({ system: SYSTEM, messages: MESSAGES }));
    expect(chunks.join("")).toBe("Hello");
  });

  it("what is simulated stays local: assertions run against the stub, not the network", async () => {
    process.env.GEMINI_API_KEY = "test";
    const { fetchMock } = stubFetch(() =>
      sseResponse(['data: {"candidates":[{"content":{"parts":[{"text":"Stub"}]}}]}\n']),
    );

    const chunks = await collect(streamMiraReply({ system: SYSTEM, messages: MESSAGES }));

    expect(chunks.join("")).toBe("Stub");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("streamMiraReply fallback", () => {
  it("falls back to OpenAI SSE when Gemini returns HTTP 500", async () => {
    process.env.GEMINI_API_KEY = "test";
    process.env.OPENAI_API_KEY = "test";

    const { calls, fetchMock } = stubFetch((url) => {
      if (url.includes("generativelanguage.googleapis.com")) {
        return new Response("upstream failure", { status: 500 });
      }
      expect(url).toContain("api.openai.com");
      return sseResponse([
        'data: {"choices":[{"delta":{"content":"Fallback"}}]}\n',
        "data: [DONE]\n",
      ]);
    });

    const chunks = await collect(streamMiraReply({ system: SYSTEM, messages: MESSAGES }));

    expect(chunks.join("")).toBe("Fallback");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(calls[0].url).toContain("generativelanguage.googleapis.com");
    expect(calls[1].url).toContain("api.openai.com");
  });

  it("falls back to OpenAI when the Gemini request throws", async () => {
    process.env.GEMINI_API_KEY = "test";
    process.env.OPENAI_API_KEY = "test";

    const { calls } = stubFetch((url) => {
      if (url.includes("generativelanguage.googleapis.com")) {
        throw new Error("socket hang up");
      }
      return sseResponse([
        'data: {"choices":[{"delta":{"content":"Second"}}]}\n',
        'data: {"choices":[{"delta":{"content":" Try"}}]}\n',
        "data: [DONE]\n",
      ]);
    });

    const chunks = await collect(streamMiraReply({ system: SYSTEM, messages: MESSAGES }));

    expect(chunks.join("")).toBe("Second Try");
    expect(calls[1].url).toContain("api.openai.com");
  });

  it("aborts a hanging Gemini request at the 2 second first-token cap and falls back", async () => {
    process.env.GEMINI_API_KEY = "test";

    const { calls } = stubFetch((_url, init) => {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        const onAbort = () => reject(abortError());
        if (signal?.aborted) {
          onAbort();
          return;
        }
        signal?.addEventListener("abort", onAbort, { once: true });
        // Intentionally never resolves without an abort.
      });
    });

    const startedAt = Date.now();
    const chunks = await collect(streamMiraReply({ system: SYSTEM, messages: MESSAGES }));
    const elapsed = Date.now() - startedAt;
    const text = chunks.join("");

    expect(elapsed).toBeGreaterThanOrEqual(1_500);
    expect(elapsed).toBeLessThan(3_500);
    expect(text).toContain("Testing chunks please.");
    expect(calls).toHaveLength(1);
  }, 10_000);
});

describe("streamMiraReply with tokenrouter", () => {
  it("uses the tokenrouter OpenAI-compatible endpoint and model", async () => {
    process.env.TOKENROUTER_API_KEY = "test";
    process.env.TOKENROUTER_BASE_URL = "https://api.tokenrouter.com/v1/";
    process.env.TOKENROUTER_MODEL = "deepseek/deepseek-v4.1-flash-1214-free";

    const { calls } = stubFetch((url, init) => {
      expect(url).toBe("https://api.tokenrouter.com/v1/chat/completions");
      expect(url).not.toContain("api.openai.com");
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe("Bearer test");
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(body.model).toBe("deepseek/deepseek-v4.1-flash-1214-free");
      expect(body.thinking).toEqual({ type: "disabled" });
      expect(body.reasoning_effort).toBeUndefined();
      expect(body.stream).toBe(true);
      expect(body.messages).toBeInstanceOf(Array);
      return sseResponse([
        'data: {"choices":[{"delta":{"content":"Token"}}]}\n',
        'data: {"choices":[{"delta":{"content":"router"}}]}\n',
        "data: [DONE]\n",
      ]);
    });

    const chunks = await collect(streamMiraReply({ system: SYSTEM, messages: MESSAGES }));

    expect(chunks.join("")).toBe("Tokenrouter");
    expect(calls).toHaveLength(1);
    expect(llmMode()).toBe("tokenrouter");
  });

  it("can re-enable DeepSeek thinking with reasoning_effort", async () => {
    process.env.TOKENROUTER_API_KEY = "test";
    process.env.TOKENROUTER_MODEL = "deepseek/deepseek-v4.1-flash-1214-free";
    process.env.TOKENROUTER_THINKING = "enabled";
    process.env.TOKENROUTER_REASONING_EFFORT = "low";

    stubFetch((_url, init) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(body.thinking).toEqual({ type: "enabled" });
      expect(body.reasoning_effort).toBe("low");
      return sseResponse([
        'data: {"choices":[{"delta":{"content":"Thinking"}}]}\n',
        "data: [DONE]\n",
      ]);
    });

    const chunks = await collect(streamMiraReply({ system: SYSTEM, messages: MESSAGES }));
    expect(chunks.join("")).toBe("Thinking");
  });

  it("falls back to Gemini when tokenrouter fails before yielding", async () => {
    process.env.TOKENROUTER_API_KEY = "test";
    process.env.GEMINI_API_KEY = "test";

    const { calls } = stubFetch((url) => {
      if (url.includes("api.tokenrouter.com")) {
        return new Response("upstream failure", { status: 500 });
      }
      return sseResponse([
        'data: {"candidates":[{"content":{"parts":[{"text":"Gemini fallback"}]}}]}\n',
        "data: [DONE]\n",
      ]);
    });

    const events: Array<{ provider: string; outcome: string; message?: string }> = [];
    const chunks = await collect(
      streamMiraReply({
        system: SYSTEM,
        messages: MESSAGES,
        onProviderEvent: (event) => events.push(event),
      }),
    );

    expect(chunks.join("")).toBe("Gemini fallback");
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toContain("api.tokenrouter.com");
    expect(calls[1].url).toContain("generativelanguage.googleapis.com");
    expect(events).toEqual([
      { provider: "tokenrouter", outcome: "error", message: "tokenrouter_http_500" },
      { provider: "gemini", outcome: "success" },
    ]);
  });
});

describe("streamMiraReply abort handling", () => {
  it("throws AbortError on an already-aborted signal and never calls fetch", async () => {
    process.env.GEMINI_API_KEY = "test";
    const controller = new AbortController();
    controller.abort();

    const { fetchMock } = stubFetch(() => {
      throw new Error("fetch must not run after abort");
    });

    await expect(
      collect(streamMiraReply({ system: SYSTEM, messages: MESSAGES, signal: controller.signal })),
    ).rejects.toMatchObject({ name: "AbortError" });

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("completeJson", () => {
  it("parses a fenced Gemini JSON response", async () => {
    process.env.GEMINI_API_KEY = "test";
    process.env.GEMINI_MODEL = "gemini-test-model";

    const { calls } = stubFetch((url) => {
      expect(url).toContain(":generateContent");
      expect(url).toContain("gemini-test-model");
      return jsonResponse({
        candidates: [
          {
            content: {
              parts: [{ text: '```json\n{"answer":42,"label":"gemini"}\n```' }],
            },
          },
        ],
      });
    });

    const result = await completeJson<{ answer: number; label: string }>({
      system: "system",
      user: "user",
    });

    expect(result).toEqual({ answer: 42, label: "gemini" });
    expect(calls).toHaveLength(1);
  });

  it("parses an OpenAI JSON response", async () => {
    process.env.OPENAI_API_KEY = "test";

    const { calls } = stubFetch((url) => {
      expect(url).toContain("api.openai.com");
      return jsonResponse({
        choices: [{ message: { content: '{"answer":"openai"}' } }],
      });
    });

    const result = await completeJson<{ answer: string }>({
      system: "system",
      user: "user",
    });

    expect(result).toEqual({ answer: "openai" });
    expect(calls).toHaveLength(1);
  });

  it("parses a tokenrouter JSON response without response_format", async () => {
    process.env.TOKENROUTER_API_KEY = "test";

    const { calls } = stubFetch((url, init) => {
      expect(url).toContain("api.tokenrouter.com/v1/chat/completions");
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(body.response_format).toBeUndefined();
      expect(body.model).toBe("deepseek/deepseek-v4.1-flash-1214-free");
      return jsonResponse({
        choices: [{ message: { content: '{"answer":"tokenrouter"}' } }],
      });
    });

    const result = await completeJson<{ answer: string }>({
      system: "system",
      user: "user",
    });

    expect(result).toEqual({ answer: "tokenrouter" });
    expect(calls).toHaveLength(1);
  });

  it("throws when the provider returns invalid JSON", async () => {
    process.env.OPENAI_API_KEY = "test";

    stubFetch(() =>
      jsonResponse({ choices: [{ message: { content: "this is not json" } }] }),
    );

    await expect(completeJson({ system: "system", user: "user" })).rejects.toThrow();
  });

  it("throws llm_not_configured when no provider key is present", async () => {
    stubFetch(() => {
      throw new Error("fetch must not run without credentials");
    });

    await expect(completeJson({ system: "system", user: "user" })).rejects.toThrow(
      "llm_not_configured",
    );
  });
});

describe("llmMode", () => {
  it("prioritizes tokenrouter, then Gemini, then OpenAI, then mock", () => {
    process.env.TOKENROUTER_API_KEY = "test";
    process.env.GEMINI_API_KEY = "test";
    process.env.OPENAI_API_KEY = "test";
    expect(llmMode()).toBe("tokenrouter");

    delete process.env.TOKENROUTER_API_KEY;
    expect(llmMode()).toBe("gemini");

    delete process.env.GEMINI_API_KEY;
    expect(llmMode()).toBe("openai");

    delete process.env.OPENAI_API_KEY;
    expect(llmMode()).toBe("mock");
  });
});

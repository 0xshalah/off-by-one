/**
 * Extraction sidecar tests for src/server/extraction.ts.
 *
 * What is real: the deterministic heuristic extractor, the zod validation and
 * normalization pipeline, node clamping and the never-throw contract.
 *
 * What is simulated: the provider call. `./llm` is mocked with `vi.mock`, so
 * `completeJson` can reject (the "no provider configured" path that forces the
 * heuristic) or resolve a hand-written structured result (the LLM path).
 * Provider keys are still cleared and restored around every test so a real key
 * on the machine can never widen the test surface. No network, no real keys.
 *
 * ASCII only. No em dashes, no en dashes, no smart quotes.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import type { SessionRecord } from "../lib/types";
import { completeJson } from "./llm";
import { extractTurn } from "./extraction";

vi.mock("./llm", () => ({ completeJson: vi.fn() }));

const mockedCompleteJson = completeJson as unknown as Mock;

const MANAGED_KEYS = ["GEMINI_API_KEY", "OPENAI_API_KEY", "DATABASE_PATH", "METRICS_PATH"] as const;

let savedEnv: Record<string, string | undefined> = {};

const ISO = "2026-01-01T00:00:00.000Z";

function makeSession(overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    sessionKey: "client:web_extraction_test",
    chapter: 3,
    trust: 20,
    callerName: null,
    endingBranch: null,
    activeConfig: {
      interruptSensitivity: "low",
      ttsProvider: "ElevenLabs",
      voiceTier: "flash",
      llmProvider: "mock",
      maxSentences: 2,
    },
    flags: {
      factCount: 0,
      opinionCaptured: false,
      calmed: false,
      escalated: false,
      endingDelivered: false,
    },
    createdAt: ISO,
    updatedAt: ISO,
    ...overrides,
  };
}

const session = makeSession();

function run(callerText: string, overrides: Partial<Parameters<typeof extractTurn>[0]> = {}) {
  return extractTurn({
    session,
    callerText,
    miraText: "Go on.",
    chapter: 3,
    ...overrides,
  });
}

beforeEach(() => {
  savedEnv = {};
  for (const key of MANAGED_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
  process.env.DATABASE_PATH = ":memory:";
  process.env.METRICS_PATH = ":memory:";

  mockedCompleteJson.mockReset();
  // With no provider configured completeJson throws, which is exactly the
  // path that must fall back to the deterministic heuristic.
  mockedCompleteJson.mockRejectedValue(new Error("llm_not_configured"));
});

afterEach(() => {
  vi.restoreAllMocks();
  for (const key of MANAGED_KEYS) {
    const value = savedEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("heuristic extraction (provider unavailable)", () => {
  it("detects the caller's first name and stores a person node", async () => {
    const result = await run("Hi, my name is Alex and I hate rainy Tuesdays.");

    expect(result.callerName).toBe("Alex");
    expect(result.nodes.some((node) => node.kind === "person")).toBe(true);
    expect(result.nodes[0].summary).toContain("Alex");
    expect(result.trustDelta).toBeGreaterThanOrEqual(-15);
    expect(result.trustDelta).toBeLessThanOrEqual(15);
  });

  it("captures an honest opinion and stores a place node for the house", async () => {
    const result = await run("Honestly, I think she should keep the house.");

    expect(result.flags.opinionCaptured).toBe(true);
    const kinds = result.nodes.map((node) => node.kind);
    expect(
      kinds.some((kind) => kind === "place" || kind === "object" || kind === "contradiction"),
    ).toBe(true);
    expect(result.nodes.some((node) => node.summary.toLowerCase().includes("house"))).toBe(true);
  });

  it("marks calmed when the caller soothes the line", async () => {
    const result = await run("Calm down, it is going to be okay.");

    expect(result.flags.calmed).toBe(true);
    expect(result.flags.escalated).not.toBe(true);
  });

  it("marks escalated when the caller turns hostile", async () => {
    const result = await run("I am furious, this is insane");

    expect(result.flags.escalated).toBe(true);
    expect(result.flags.calmed).not.toBe(true);
  });

  it("returns an empty result without throwing on empty input", async () => {
    const result = await run("   ");

    expect(result.nodes).toEqual([]);
    expect(result.trustDelta).toBe(0);
    expect(result.callerName).toBeNull();
    expect(result.flags).toEqual({});
    expect(mockedCompleteJson).not.toHaveBeenCalled();
  });

  it("keeps heuristic trust deltas inside the -15 to 15 clamp", async () => {
    const result = await run("My name is Alex, I think the house is fine, calm down");
    expect(result.trustDelta).toBeGreaterThanOrEqual(-15);
    expect(result.trustDelta).toBeLessThanOrEqual(15);
  });
});

describe("LLM extraction path", () => {
  it("passes valid nodes and flags through and drops unknown kinds", async () => {
    mockedCompleteJson.mockReset();
    mockedCompleteJson.mockResolvedValue({
      nodes: [
        {
          kind: "person",
          summary: "Sam is the caller's first name.",
          verbatim: "Call me Sam.",
          confidence: 0.9,
        },
        {
          kind: "gossip",
          summary: "An unsupported kind.",
          verbatim: "Something the schema does not allow.",
          confidence: 0.4,
        },
        {
          kind: "place",
          summary: "Caller mentioned the harbor.",
          verbatim: "I was down at the harbor.",
          confidence: 0.7,
        },
      ],
      trustDelta: 9,
      callerName: "Sam",
      flags: { opinionCaptured: true, calmed: false, escalated: true },
      rationale: "shared a name and a place",
    });

    const result = await run("Call me Sam. I was down at the harbor.", {
      session: makeSession({ chapter: 4 }),
      chapter: 4,
    });

    expect(result.nodes.map((node) => node.kind)).toEqual(["person", "place"]);
    expect(result.nodes[0].chapter).toBe(4);
    expect(result.callerName).toBe("Sam");
    expect(result.trustDelta).toBe(9);
    expect(result.flags).toEqual({ opinionCaptured: true, escalated: true });
    expect(result.rationale).toBe("shared a name and a place");

    expect(mockedCompleteJson).toHaveBeenCalledTimes(1);
    const call = mockedCompleteJson.mock.calls[0][0] as { user: string };
    expect(call.user).toContain("Call me Sam.");
  });

  it("keeps a mocked 15 and -15 trust delta at the clamp boundary", async () => {
    mockedCompleteJson.mockReset();
    mockedCompleteJson.mockResolvedValueOnce({
      nodes: [],
      trustDelta: 15,
      callerName: null,
      flags: {},
      rationale: "warm",
    });
    mockedCompleteJson.mockResolvedValueOnce({
      nodes: [],
      trustDelta: -15,
      callerName: null,
      flags: {},
      rationale: "cold",
    });

    expect((await run("Thanks for listening.")).trustDelta).toBe(15);
    expect((await run("I am done talking.")).trustDelta).toBe(-15);
  });

  it("falls back to the heuristic and stays clamped when the model sends out-of-range trust", async () => {
    mockedCompleteJson.mockReset();
    mockedCompleteJson.mockResolvedValue({
      nodes: [],
      trustDelta: 99,
      callerName: "Alex",
      flags: {},
      rationale: "invalid range",
    });

    const result = await run("My name is Alex.");

    expect(result.trustDelta).toBeGreaterThanOrEqual(-15);
    expect(result.trustDelta).toBeLessThanOrEqual(15);
    expect(result.callerName).toBe("Alex");
    expect(result.rationale).toContain("heuristic");
  });

  it("falls back to the heuristic when the provider call rejects", async () => {
    const result = await run("My name is Alex.");

    expect(result.callerName).toBe("Alex");
    expect(result.rationale).toContain("heuristic");
  });
});

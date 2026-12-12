import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  CHAPTER_CONFIG,
  ENDING_ORDER,
  advanceIfEligible,
  applyTrustDelta,
  clampTrust,
  endingFor,
  gatesFor,
  judgePreset,
  nextChapter,
  resolveEnding,
} from "./state-machine";
import {
  addMemoryNode,
  addTurn,
  countFacts,
  getOrCreateSession,
  getSession,
  listEvents,
  listMemoryNodes,
  listRecentTurns,
  listSessions,
  recordEvent,
  resetSession,
  saveSession,
  seedChapter,
} from "./db";
import { CHAPTERS } from "./types";
import type { ChapterNumber, SessionFlags, SessionRecord } from "./types";

type SessionOverrides = Omit<Partial<SessionRecord>, "flags"> & {
  flags?: Partial<SessionFlags>;
};

function makeSession(overrides: SessionOverrides = {}): SessionRecord {
  const base: SessionRecord = {
    sessionKey: "client:web_test",
    chapter: 1,
    trust: 10,
    callerName: null,
    endingBranch: null,
    activeConfig: CHAPTER_CONFIG[1],
    flags: {
      factCount: 0,
      opinionCaptured: false,
      calmed: false,
      escalated: false,
      endingDelivered: false,
    },
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  return {
    ...base,
    ...overrides,
    activeConfig: overrides.activeConfig ?? base.activeConfig,
    flags: { ...base.flags, ...(overrides.flags ?? {}) },
  };
}

function chapterSession(
  chapter: ChapterNumber,
  overrides: SessionOverrides = {},
): SessionRecord {
  return makeSession({
    chapter,
    activeConfig: CHAPTER_CONFIG[chapter],
    ...overrides,
  });
}

function factNodeCount(nodes: ReturnType<typeof judgePreset>["nodes"]): number {
  return nodes.filter((node) => node.kind !== "person" && (node.confidence ?? 0.8) >= 0.5)
    .length;
}

describe("clampTrust", () => {
  it("clamps below zero and above one hundred", () => {
    expect(clampTrust(-12)).toBe(0);
    expect(clampTrust(0)).toBe(0);
    expect(clampTrust(140)).toBe(100);
    expect(clampTrust(100)).toBe(100);
  });

  it("rounds fractional trust to an integer", () => {
    expect(clampTrust(42.4)).toBe(42);
    expect(clampTrust(42.5)).toBe(43);
    expect(clampTrust(Number.NaN)).toBe(0);
  });
});

describe("applyTrustDelta", () => {
  it("returns a new session at the clamped trust", () => {
    const session = makeSession({ trust: 95 });
    const next = applyTrustDelta(session, 15);

    expect(next.trust).toBe(100);
    expect(session.trust).toBe(95);
    expect(next).not.toBe(session);
  });

  it("clamps a negative delta at zero", () => {
    const session = makeSession({ trust: 5 });
    expect(applyTrustDelta(session, -20).trust).toBe(0);
  });
});

describe("gatesFor", () => {
  it("marks the chapter 1 gate pending and the rest waiting", () => {
    const gates = gatesFor(makeSession());
    expect(gates.map((gate) => gate.id)).toEqual([
      "caller_name",
      "fact_count",
      "opinion_captured",
      "calmed_or_escalated",
      "ending_delivered",
    ]);
    expect(gates.map((gate) => gate.status)).toEqual([
      "pending",
      "waiting",
      "waiting",
      "waiting",
      "waiting",
    ]);
  });

  it("passes the caller name gate once a name exists", () => {
    const gates = gatesFor(makeSession({ callerName: "Alex" }));
    expect(gates[0].status).toBe("passed");
    expect(gates[1].status).toBe("waiting");
  });

  it("tracks the chapter 2 fact gate", () => {
    const chapter2 = chapterSession(2, { callerName: "Alex" });
    expect(gatesFor(chapter2)[0].status).toBe("passed");
    expect(gatesFor(chapter2)[1].status).toBe("pending");

    const withFact = chapterSession(2, {
      callerName: "Alex",
      flags: { factCount: 1 },
    });
    expect(gatesFor(withFact)[1].status).toBe("passed");
  });

  it("tracks the chapter 3 opinion gate", () => {
    const waiting = chapterSession(3, { callerName: "Alex", flags: { factCount: 1 } });
    expect(gatesFor(waiting)[2].status).toBe("pending");

    const passed = chapterSession(3, {
      callerName: "Alex",
      flags: { factCount: 1, opinionCaptured: true },
    });
    expect(gatesFor(passed)[2].status).toBe("passed");
  });

  it("passes chapter 4 when the caller calmed or escalated", () => {
    const waiting = chapterSession(4, {
      callerName: "Alex",
      flags: { factCount: 1, opinionCaptured: true },
    });
    expect(gatesFor(waiting)[3].status).toBe("pending");

    const calmed = chapterSession(4, {
      callerName: "Alex",
      flags: { factCount: 1, opinionCaptured: true, calmed: true },
    });
    expect(gatesFor(calmed)[3].status).toBe("passed");

    const escalated = chapterSession(4, {
      callerName: "Alex",
      flags: { factCount: 1, opinionCaptured: true, escalated: true },
    });
    expect(gatesFor(escalated)[3].status).toBe("passed");
  });

  it("tracks the chapter 5 ending gate", () => {
    const waiting = chapterSession(5, {
      callerName: "Alex",
      flags: { factCount: 2, opinionCaptured: true, calmed: true },
    });
    expect(gatesFor(waiting)[4].status).toBe("pending");

    const delivered = chapterSession(5, {
      callerName: "Alex",
      endingBranch: "middle",
      flags: {
        factCount: 2,
        opinionCaptured: true,
        calmed: true,
        endingDelivered: true,
      },
    });
    expect(gatesFor(delivered)[4].status).toBe("passed");
  });
});

describe("chapter progression", () => {
  it("uses the PRD pacing config per chapter", () => {
    expect(CHAPTER_CONFIG[1].interruptSensitivity).toBe("low");
    expect(CHAPTER_CONFIG[2].interruptSensitivity).toBe("low");
    expect(CHAPTER_CONFIG[3].interruptSensitivity).toBe("low");
    expect(CHAPTER_CONFIG[4].interruptSensitivity).toBe("high");
    expect(CHAPTER_CONFIG[5].interruptSensitivity).toBe("low");

    expect(CHAPTER_CONFIG[1].maxSentences).toBe(3);
    expect(CHAPTER_CONFIG[3].maxSentences).toBe(3);
    expect(CHAPTER_CONFIG[4].maxSentences).toBe(2);
    expect(CHAPTER_CONFIG[5].maxSentences).toBe(4);

    for (const chapter of CHAPTERS) {
      expect(CHAPTER_CONFIG[chapter].ttsProvider).toBe("ElevenLabs");
      expect(CHAPTER_CONFIG[chapter].voiceTier).toBe("demo");
      expect(CHAPTER_CONFIG[chapter].llmProvider).toBe("gemini");
    }
  });

  it("advances one chapter at a time and never past five", () => {
    expect(nextChapter(chapterSession(1))).toBe(2);
    expect(nextChapter(chapterSession(2))).toBe(3);
    expect(nextChapter(chapterSession(3))).toBe(4);
    expect(nextChapter(chapterSession(4))).toBe(5);
    expect(nextChapter(chapterSession(5))).toBe(5);
  });

  it("advances and swaps in the next pacing config when the gate passes", () => {
    const result = advanceIfEligible(makeSession({ callerName: "Alex" }));
    expect(result.advanced).toBe(true);
    expect(result.session.chapter).toBe(2);
    expect(result.session.activeConfig).toEqual(CHAPTER_CONFIG[2]);
    expect(result.session.trust).toBe(10);
  });

  it("does not advance while the current gate is pending", () => {
    const result = advanceIfEligible(makeSession());
    expect(result.advanced).toBe(false);
    expect(result.session.chapter).toBe(1);
  });

  it("resolves the ending at chapter 5 without advancing", () => {
    const session = chapterSession(5, {
      trust: 75,
      callerName: "Alex",
      flags: {
        factCount: 3,
        opinionCaptured: true,
        calmed: true,
        endingDelivered: true,
      },
    });
    const result = advanceIfEligible(session);

    expect(result.advanced).toBe(false);
    expect(result.session.chapter).toBe(5);
    expect(result.session.endingBranch).toBe("high_trust");
    expect(session.endingBranch).toBeNull();
  });

  it("leaves the ending unset until it is delivered", () => {
    const session = chapterSession(5, {
      trust: 75,
      callerName: "Alex",
      flags: {
        factCount: 3,
        opinionCaptured: true,
        calmed: true,
      },
    });
    const result = advanceIfEligible(session);
    expect(result.session.endingBranch).toBeNull();
  });
});

describe("resolveEnding and endingFor", () => {
  it("resolves all three branches at their boundaries", () => {
    expect(resolveEnding(70, 3)).toBe("high_trust");
    expect(resolveEnding(100, 10)).toBe("high_trust");
    expect(resolveEnding(69, 3)).toBe("middle");
    expect(resolveEnding(70, 2)).toBe("middle");
    expect(resolveEnding(40, 1)).toBe("middle");
    expect(resolveEnding(39, 5)).toBe("low_trust");
    expect(resolveEnding(0, 0)).toBe("low_trust");
  });

  it("describes each branch with a distinct title, condition and description", () => {
    const endings = ENDING_ORDER.map(endingFor);
    expect(endings).toHaveLength(3);
    expect(new Set(endings.map((ending) => ending.title)).size).toBe(3);
    expect(new Set(endings.map((ending) => ending.description)).size).toBe(3);

    for (const ending of endings) {
      expect(ending.branch).toBeTruthy();
      expect(ending.condition.length).toBeGreaterThan(0);
      expect(ending.description.length).toBeGreaterThan(0);
    }
  });
});

describe("judgePreset", () => {
  it("creates the documented chapter 5 default preset", () => {
    const preset = judgePreset(5, "default");
    expect(preset.trust).toBe(58);
    expect(preset.flags.factCount).toBe(2);
    expect(factNodeCount(preset.nodes)).toBe(2);
    expect(resolveEnding(preset.trust, preset.flags.factCount)).toBe("middle");
    expect(preset.flags.opinionCaptured).toBe(true);
    expect(preset.flags.calmed).toBe(true);
    expect(preset.flags.endingDelivered).toBe(false);
  });

  it("creates the high trust variant with four facts", () => {
    const preset = judgePreset(5, "high_trust");
    expect(preset.trust).toBe(82);
    expect(preset.flags.factCount).toBe(4);
    expect(factNodeCount(preset.nodes)).toBe(4);
    expect(resolveEnding(preset.trust, preset.flags.factCount)).toBe("high_trust");
  });

  it("creates the low trust variant with one fact", () => {
    const preset = judgePreset(5, "low_trust");
    expect(preset.trust).toBe(22);
    expect(preset.flags.factCount).toBe(1);
    expect(factNodeCount(preset.nodes)).toBe(1);
    expect(resolveEnding(preset.trust, preset.flags.factCount)).toBe("low_trust");
  });

  it("is coherent for every chapter and variant", () => {
    const variants = ["default", "high_trust", "low_trust"] as const;
    for (const chapter of CHAPTERS) {
      for (const variant of variants) {
        const preset = judgePreset(chapter, variant);
        expect(preset.trust).toBeGreaterThanOrEqual(0);
        expect(preset.trust).toBeLessThanOrEqual(100);
        expect(preset.flags.factCount).toBe(factNodeCount(preset.nodes));
        expect(preset.flags.factCount).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe("db session contract", () => {
  let originalDatabasePath: string | undefined;

  beforeAll(() => {
    originalDatabasePath = process.env.DATABASE_PATH;
    process.env.DATABASE_PATH = ":memory:";
  });

  afterAll(() => {
    if (originalDatabasePath === undefined) {
      delete process.env.DATABASE_PATH;
    } else {
      process.env.DATABASE_PATH = originalDatabasePath;
    }
  });

  it("creates a session with the documented defaults", () => {
    const session = getOrCreateSession("client:web_db_defaults");
    expect(session.chapter).toBe(1);
    expect(session.trust).toBe(10);
    expect(session.callerName).toBeNull();
    expect(session.endingBranch).toBeNull();
    expect(session.flags).toEqual({
      factCount: 0,
      opinionCaptured: false,
      calmed: false,
      escalated: false,
      endingDelivered: false,
    });
    expect(session.activeConfig).toEqual(CHAPTER_CONFIG[1]);
    expect(session.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(session.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("stores nodes, turns and events and counts only facts", () => {
    const key = "client:web_db_graph";
    getOrCreateSession(key);

    addMemoryNode({
      sessionKey: key,
      kind: "person",
      summary: "The caller is Alex.",
      verbatim: '"It is Alex."',
      chapter: 1,
      confidence: 0.9,
    });
    addMemoryNode({
      sessionKey: key,
      kind: "place",
      summary: "Two streets from the cannery.",
      verbatim: '"Two streets from the cannery."',
      chapter: 1,
    });
    addMemoryNode({
      sessionKey: key,
      kind: "object",
      summary: "A smudged box.",
      verbatim: '"The box is smudged."',
      chapter: 1,
      confidence: 0.2,
    });

    expect(countFacts(key)).toBe(1);
    expect(listMemoryNodes(key)).toHaveLength(3);
    expect(listMemoryNodes(key, ["place", "object"])).toHaveLength(2);

    addTurn({ sessionKey: key, chapter: 1, role: "caller", text: "Hello?" });
    addTurn({
      sessionKey: key,
      chapter: 1,
      role: "mira",
      text: "Who did you mean to call?",
      ttftMs: 320,
      ttsFirstByteMs: 210,
      totalTurnMs: 900,
    });
    expect(listRecentTurns(key, 1)).toHaveLength(1);
    expect(listRecentTurns(key).map((turn) => turn.role)).toEqual(["caller", "mira"]);

    recordEvent(key, "node_added", "place node added");
    recordEvent(key, "trust_updated", "Trust set to 25");
    expect(listEvents(key).map((event) => event.type)).toEqual([
      "node_added",
      "trust_updated",
    ]);
  });

  it("seeds a chapter, resolves the preset ending and resets cleanly", () => {
    const key = "client:web_db_seed";
    const seeded = seedChapter(key, 5, "default");

    expect(seeded.chapter).toBe(5);
    expect(seeded.trust).toBe(58);
    expect(seeded.callerName).toBe("Alex");
    expect(seeded.flags.factCount).toBe(2);
    expect(countFacts(key)).toBe(2);
    expect(listRecentTurns(key).length).toBeGreaterThan(0);
    expect(listEvents(key).some((event) => event.type === "seed")).toBe(true);
    expect(listSessions(10).some((session) => session.sessionKey === key)).toBe(true);

    const delivered = {
      ...seeded,
      flags: { ...seeded.flags, endingDelivered: true },
    };
    const outcome = advanceIfEligible(delivered);
    expect(outcome.advanced).toBe(false);
    expect(outcome.session.endingBranch).toBe("middle");

    resetSession(key);
    const reset = getSession(key);
    expect(reset).not.toBeNull();
    expect(reset?.chapter).toBe(1);
    expect(reset?.trust).toBe(10);
    expect(reset?.callerName).toBeNull();
    expect(countFacts(key)).toBe(0);
    expect(listRecentTurns(key)).toHaveLength(0);
    expect(listEvents(key)).toHaveLength(0);
  });

  it("persists a saved session with its new pacing config", () => {
    const key = "client:web_db_save";
    const session = getOrCreateSession(key);

    saveSession({
      ...session,
      chapter: 2,
      trust: 42,
      callerName: "Alex",
      flags: { ...session.flags, factCount: 1 },
      activeConfig: CHAPTER_CONFIG[2],
    });

    const stored = getSession(key);
    expect(stored?.chapter).toBe(2);
    expect(stored?.trust).toBe(42);
    expect(stored?.callerName).toBe("Alex");
    expect(stored?.flags.factCount).toBe(1);
    expect(stored?.activeConfig).toEqual(CHAPTER_CONFIG[2]);
  });
});

/**
 * Prompt QA for Mira Halvorsen.
 *
 * These tests protect the canon lines, the chapter gates, the three-push
 * disclosure, the memory grouping, the 1,800-token trim behavior and the
 * anti-break-character rules. They are intentionally string-level checks:
 * the prompt is the product surface, so a small edit in prompts.ts should
 * have to survive this suite.
 *
 * ASCII only. No em dashes, no en dashes, no smart quotes.
 */

import { describe, expect, it } from "vitest";
import { CHAPTER_CONFIG } from "../lib/state-machine";
import { CHAPTERS } from "../lib/types";
import type {
  ChapterNumber,
  EndingBranch,
  MemoryKind,
  MemoryNode,
  SessionFlags,
  SessionRecord,
  Turn,
  TurnRole,
} from "../lib/types";
import {
  CHAPTER_PROMPTS,
  ENDING_SCRIPTS,
  STALL_LINES,
  SYSTEM_PROMPT,
  buildSystemPrompt,
  epilogueVoicemail,
  openingLine,
} from "./prompts";

type SessionOverrides = Omit<Partial<SessionRecord>, "flags"> & {
  flags?: Partial<SessionFlags>;
};

const ISO = "2026-01-01T00:00:00.000Z";

function makeSession(overrides: SessionOverrides = {}): SessionRecord {
  const base: SessionRecord = {
    sessionKey: "client:web_prompt_test",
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
    createdAt: ISO,
    updatedAt: ISO,
  };

  return {
    ...base,
    ...overrides,
    activeConfig: overrides.activeConfig ?? base.activeConfig,
    flags: { ...base.flags, ...(overrides.flags ?? {}) },
  };
}

let nodeId = 0;

function makeNode(
  kind: MemoryKind,
  summary: string,
  verbatim: string,
  overrides: Partial<MemoryNode> = {},
): MemoryNode {
  nodeId += 1;
  return {
    id: nodeId,
    sessionKey: "client:web_prompt_test",
    kind,
    summary,
    verbatim,
    chapter: 3,
    confidence: 0.85,
    createdAt: ISO,
    ...overrides,
  };
}

let turnId = 0;

function makeTurn(
  role: TurnRole,
  text: string,
  overrides: Partial<Turn> = {},
): Turn {
  turnId += 1;
  return {
    id: turnId,
    sessionKey: "client:web_prompt_test",
    chapter: 3,
    role,
    text,
    ttftMs: null,
    ttsFirstByteMs: null,
    totalTurnMs: null,
    createdAt: ISO,
    ...overrides,
  };
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

const ENDING_BRANCHES: EndingBranch[] = ["high_trust", "middle", "low_trust"];

const TIRED_LINE = "I am a very tired impression of a person";

/**
 * Every exported prompt or spoken string, labelled so a failure names the
 * exact surface that broke.
 */
function allPromptStrings(): Array<{ label: string; text: string }> {
  const entries: Array<{ label: string; text: string }> = [
    { label: "SYSTEM_PROMPT", text: SYSTEM_PROMPT },
    { label: "epilogueVoicemail()", text: epilogueVoicemail() },
  ];

  for (const chapter of CHAPTERS) {
    const config = CHAPTER_PROMPTS[chapter];
    entries.push(
      { label: `CHAPTER_PROMPTS[${chapter}].objective`, text: config.objective },
      { label: `CHAPTER_PROMPTS[${chapter}].openingLine`, text: config.openingLine },
      { label: `CHAPTER_PROMPTS[${chapter}].systemAddendum`, text: config.systemAddendum },
    );
  }

  for (const chapter of CHAPTERS) {
    STALL_LINES[chapter].forEach((line, index) => {
      entries.push({ label: `STALL_LINES[${chapter}][${index}]`, text: line });
    });
  }

  for (const branch of ENDING_BRANCHES) {
    entries.push({ label: `ENDING_SCRIPTS[${branch}]`, text: ENDING_SCRIPTS[branch] });
  }

  return entries;
}

function performableStrings(): Array<{ label: string; text: string }> {
  return allPromptStrings().filter((entry) => entry.label !== "SYSTEM_PROMPT");
}

/**
 * Instruction lines may quote a banned phrase in order to ban it. Only those
 * prohibition lines are ignored when scanning the global system prompt.
 */
function withoutProhibitionLines(text: string): string {
  return text
    .split("\n")
    .filter((line) => !/\b(Banned|Never say|Never use|Never offer|Never mention)\b/i.test(line))
    .join("\n");
}

function nonAsciiChars(value: string): string[] {
  return [...value].filter((char) => char.codePointAt(0)! > 127);
}

describe("canonical opening lines", () => {
  it("call 1 opens with the exact wrong-number cue", () => {
    expect(openingLine(1)).toBe(
      "Wait. You are not Martin from the probate office, are you?",
    );
    expect(CHAPTER_PROMPTS[1].openingLine).toBe(openingLine(1));
  });

  it("call 2 opens with the exact first-person redial cue", () => {
    expect(openingLine(2)).toBe(
      "You were just the first person all week who did not ask what the house is worth.",
    );
    expect(CHAPTER_PROMPTS[2].openingLine).toBe(openingLine(2));
  });
});

describe("chapter prompts", () => {
  it("has all five chapters with a non-empty objective, opening line and addendum", () => {
    expect(Object.keys(CHAPTER_PROMPTS).map(Number).sort()).toEqual([1, 2, 3, 4, 5]);

    for (const chapter of CHAPTERS) {
      const config = CHAPTER_PROMPTS[chapter];
      expect(config, `chapter ${chapter}`).toBeDefined();
      expect(config.objective.trim(), `chapter ${chapter} objective`).not.toBe("");
      expect(config.openingLine.trim(), `chapter ${chapter} opening line`).not.toBe("");
      expect(config.systemAddendum.trim(), `chapter ${chapter} addendum`).not.toBe("");
    }
  });

  it("keeps the five stalls and at least four lines in every chapter", () => {
    expect(Object.keys(STALL_LINES).map(Number).sort()).toEqual([1, 2, 3, 4, 5]);

    for (const chapter of CHAPTERS) {
      expect(STALL_LINES[chapter].length, `chapter ${chapter} stall count`).toBeGreaterThanOrEqual(4);
      for (const line of STALL_LINES[chapter]) {
        expect(line.trim(), `chapter ${chapter} stall line`).not.toBe("");
      }
    }
  });
});

describe("Call 5 ending scripts", () => {
  it("contains exactly the three ending branches", () => {
    expect(Object.keys(ENDING_SCRIPTS).sort()).toEqual([
      "high_trust",
      "low_trust",
      "middle",
    ]);
    for (const branch of ENDING_BRANCHES) {
      expect(ENDING_SCRIPTS[branch].trim(), branch).not.toBe("");
    }
  });

  it("keeps every ending between 120 and 180 words", () => {
    for (const branch of ENDING_BRANCHES) {
      const words = countWords(ENDING_SCRIPTS[branch]);
      expect(words, `${branch} word count`).toBeGreaterThanOrEqual(120);
      expect(words, `${branch} word count`).toBeLessThanOrEqual(180);
    }
  });

  it("uses the branch-specific marker and does not smuggle in another branch", () => {
    const high = ENDING_SCRIPTS.high_trust.toLowerCase();
    const middle = ENDING_SCRIPTS.middle.toLowerCase();
    const low = ENDING_SCRIPTS.low_trust.toLowerCase();

    expect(high).toContain("the house stays");
    expect(middle).toContain("postponing");
    expect(low).toContain("i signed");

    expect(high).not.toContain("postponing");
    expect(high).not.toContain("i signed");
    expect(middle).not.toContain("the house stays");
    expect(middle).not.toContain("i signed");
    expect(low).not.toContain("the house stays");
    expect(low).not.toContain("postponing");
  });

  it("has no stage directions in brackets, no markdown and no branch names", () => {
    for (const branch of ENDING_BRANCHES) {
      const script = ENDING_SCRIPTS[branch];
      expect(script, branch).not.toMatch(/[\[\]]/);
      expect(script, branch).not.toContain("```");
      expect(script, branch).not.toContain("high_trust");
      expect(script, branch).not.toContain("middle");
      expect(script, branch).not.toContain("low_trust");
    }
  });
});

describe("buildSystemPrompt", () => {
  const nodes: MemoryNode[] = [
    makeNode("person", "Caller's first name is Alex", "My name is Alex."),
    makeNode("place", "Caller grew up in Fresno", "I grew up in Fresno."),
    makeNode("promise", "Caller will call on Thursday", "I will call you Thursday."),
    makeNode(
      "contradiction",
      "Caller said only child, later mentioned a brother",
      "My brother came by last week.",
    ),
    makeNode(
      "object",
      "Caller keeps a grandfather's watch",
      "I still have my grandfather's watch.",
    ),
  ];

  const turns: Turn[] = Array.from({ length: 14 }, (_, index) =>
    makeTurn(
      index % 2 === 0 ? "caller" : "mira",
      `TURN_${String(index).padStart(2, "0")} short line about the kitchen.`,
    ),
  );

  const session = makeSession({
    chapter: 3,
    trust: 44,
    callerName: "Alex",
    activeConfig: CHAPTER_CONFIG[3],
    flags: { factCount: 1 },
  });

  const prompt = buildSystemPrompt({
    chapter: 3,
    session,
    nodes,
    recentTurns: turns,
  });

  it("includes the current chapter, objective and hard gate", () => {
    expect(prompt).toContain("CURRENT CHAPTER: 3 of 5. The Favor.");
    expect(prompt).toContain(`OBJECTIVE: ${CHAPTER_PROMPTS[3].objective}`);
    expect(prompt).toContain(
      "HARD GATE: Get one honest opinion from the caller, with a reason.",
    );
    expect(prompt).toContain(
      "GATE STATE: caller name given (Alex). Trust 44 of 100.",
    );
  });

  it("renders the memory graph in fixed group order", () => {
    expect(prompt).toContain("WHAT YOU REMEMBER ABOUT THIS CALLER:");
    expect(prompt).toContain(
      'PERSON | Caller\'s first name is Alex | said: "My name is Alex." | confidence 0.85 | call 3',
    );

    const labels = ["PERSON |", "PLACE |", "PROMISE |", "CONTRADICTION |", "OBJECT |"];
    const positions = labels.map((label) => prompt.indexOf(label));
    for (const position of positions) {
      expect(position).toBeGreaterThan(-1);
    }
    for (let index = 1; index < positions.length; index += 1) {
      expect(positions[index]).toBeGreaterThan(positions[index - 1]);
    }
  });

  it("renders only the last 12 turns, oldest first, as Caller and Mira", () => {
    expect(prompt).toContain("LAST TURNS, OLDEST FIRST:");
    expect(prompt).not.toContain("TURN_00");
    expect(prompt).not.toContain("TURN_01");

    for (let index = 2; index < 14; index += 1) {
      expect(prompt).toContain(`TURN_${String(index).padStart(2, "0")}`);
    }

    expect(prompt.match(/^Caller: /gm)).toHaveLength(6);
    expect(prompt.match(/^Mira: /gm)).toHaveLength(6);
  });

  it("states the 1,800-token budget instruction", () => {
    expect(prompt).toContain("at most 1,800 tokens of memory and transcript");
    expect(prompt).toContain("Total context is at most 1,800 tokens.");
  });

  it("carries the full three-push AI disclosure script", () => {
    expect(prompt).toContain('Push 1: "Depends who is asking."');
    expect(prompt).toContain(
      'Push 2: "I am a very tired impression of a person."',
    );
    expect(prompt).toContain(
      "Push 3: \"Okay. Yes. I am not a person. But I am still the one on this phone, and I am still asking. Can we keep going?\"",
    );
    expect(prompt).toContain("After the concession:");
  });

  it("marks empty memory groups as none yet and says so for a fresh call", () => {
    const emptyPrompt = buildSystemPrompt({
      chapter: 1,
      session: makeSession({ chapter: 1, activeConfig: CHAPTER_CONFIG[1] }),
      nodes: [],
      recentTurns: [],
    });

    for (const group of ["PERSON", "PLACE", "PROMISE", "CONTRADICTION", "OBJECT"]) {
      expect(emptyPrompt).toContain(`${group}: none yet.`);
    }
    expect(emptyPrompt).toContain(
      "No turns yet. The chapter opening line has just been spoken.",
    );
  });

  it("trims to 7,200 characters without dropping the gate or any person node", () => {
    const trimKinds: MemoryKind[] = [
      "person",
      "place",
      "promise",
      "contradiction",
      "object",
    ];

    const trimNodes: MemoryNode[] = Array.from({ length: 40 }, (_, index) => {
      const kind = trimKinds[index % trimKinds.length];
      return makeNode(
        kind,
        `${kind.toUpperCase()}_MARK_${index} remembered detail`,
        `Verbatim quote ${index} about the caller's ordinary life.`,
        {
          chapter: ((index % 5) + 1) as ChapterNumber,
          confidence: 0.5 + (index % 5) * 0.09,
        },
      );
    });

    const trimTurns: Turn[] = Array.from({ length: 20 }, (_, index) =>
      makeTurn(index % 2 === 0 ? "caller" : "mira", `TURN_${String(index).padStart(2, "0")} ${"word ".repeat(120)}`, {
        chapter: 4,
      }),
    );

    const trimSession = makeSession({
      chapter: 4,
      trust: 60,
      callerName: "Alex",
      activeConfig: CHAPTER_CONFIG[4],
      flags: { factCount: 3, opinionCaptured: true },
    });

    const trimmedPrompt = buildSystemPrompt({
      chapter: 4,
      session: trimSession,
      nodes: trimNodes,
      recentTurns: trimTurns,
    });

    expect(trimmedPrompt.length).toBeLessThanOrEqual(7200);
    expect(trimmedPrompt).toContain(
      "HARD GATE: Get through the buyer at the door. End calmed or escalated. Both are valid.",
    );
    expect(trimmedPrompt).toContain(
      "SYSTEM NOTE: Some earlier details were set aside to keep the line clear.",
    );

    const personNodes = trimNodes.filter((node) => node.kind === "person");
    expect(personNodes).toHaveLength(8);
    for (const node of personNodes) {
      expect(trimmedPrompt, `person node ${node.id} survives`).toContain(node.summary);
    }

    const missing = trimNodes.filter((node) => !trimmedPrompt.includes(node.summary));
    expect(missing.length, "something was trimmed").toBeGreaterThan(0);
    expect(missing.every((node) => node.kind !== "person")).toBe(true);

    expect(trimmedPrompt).not.toContain("TURN_00");
    expect(trimmedPrompt).toContain("TURN_19");
  });
});

describe("anti-break-character guards", () => {
  const banned = [
    "As an AI language model",
    "I am an AI",
    "\u0060\u0060\u0060",
    "\u2014",
    "\u2013",
  ];

  it("keeps banned phrases out of every performable prompt string", () => {
    for (const entry of performableStrings()) {
      for (const phrase of banned) {
        expect(entry.text.includes(phrase), `${entry.label} contains ${JSON.stringify(phrase)}`).toBe(false);
      }
    }
  });

  it("keeps banned phrases out of the global prompt outside prohibition notes", () => {
    const scanned = withoutProhibitionLines(SYSTEM_PROMPT);
    for (const phrase of banned) {
      expect(scanned.includes(phrase), `SYSTEM_PROMPT contains ${JSON.stringify(phrase)}`).toBe(false);
    }
  });

  it("names the how-can-I-help phrase only once, inside the ban rule", () => {
    const hits = SYSTEM_PROMPT.split("\n").filter((line) =>
      line.includes("How can I help you today"),
    );
    expect(hits).toHaveLength(1);
    expect(hits[0]).toContain("Banned:");

    for (const entry of performableStrings()) {
      expect(entry.text.includes("How can I help you today"), entry.label).toBe(false);
    }
  });

  it("never renders a line starting with 1. or 2. as a menu option", () => {
    for (const entry of allPromptStrings()) {
      expect(entry.text, entry.label).not.toMatch(/^\s*[12][.)]\s/m);
    }
  });

  it("allows the tired-impression line only inside the push 2 disclosure rule", () => {
    expect(SYSTEM_PROMPT).toContain(TIRED_LINE);

    const systemHits = SYSTEM_PROMPT.split("\n").filter((line) =>
      line.includes(TIRED_LINE),
    );
    expect(systemHits).toHaveLength(1);
    expect(systemHits[0]).toMatch(/^Push 2:/);

    for (const entry of performableStrings()) {
      expect(entry.text.includes(TIRED_LINE), entry.label).toBe(false);
    }
  });

  it("plays a short, in-character epilogue voicemail that never mentions AI", () => {
    const voicemail = epilogueVoicemail().toLowerCase();

    expect(voicemail.trim().length).toBeGreaterThan(0);
    expect(countWords(voicemail)).toBeLessThan(120);
    expect(voicemail).not.toMatch(/\bai\b/);
    expect(voicemail).not.toMatch(/\bbot\b/);
    expect(voicemail).not.toContain("artificial");
    expect(voicemail).not.toContain("language model");
  });

  it("keeps every exported prompt string ASCII only", () => {
    const offenders = allPromptStrings().flatMap((entry) =>
      nonAsciiChars(entry.text).map(
        (char) =>
          `${entry.label} has non-ASCII U+${char.codePointAt(0)!.toString(16).toUpperCase()}`,
      ),
    );
    expect(offenders).toEqual([]);
  });
});

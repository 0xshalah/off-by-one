import { describe, expect, it } from "vitest";
import type { BuildDashboardArgs } from "./dashboard-adapter";
import { buildJudgeDashboardState, formatCallTimer } from "./dashboard-adapter";
import { CHAPTER_CONFIG } from "./state-machine";
import {
  CHAPTERS,
  CHAPTER_TITLES,
  type CallStateRecord,
  type DashboardRuntimeInfo,
  type GateStatus,
  type JudgeEvent,
  type JudgeSessionPayload,
  type LatencyStats,
  type MemoryNode,
  type SessionFlags,
  type SessionRecord,
  type Turn,
} from "./types";

const SESSION_KEY = "client:web_test";
const CHAPTER_START = "2026-01-01T00:00:00.000Z";
const NOW = new Date("2026-01-01T00:02:14.000Z");

const RUNTIME: DashboardRuntimeInfo = {
  llmMode: "gemini",
  ttsProvider: "ElevenLabs",
  twilioConfigured: true,
  relayConfigured: true,
  simulated: false,
};

const CALL_STATE: CallStateRecord = {
  sessionKey: SESSION_KEY,
  active: true,
  startedAt: CHAPTER_START,
  updatedAt: "2026-01-01T00:02:00.000Z",
  lastEvent: "barge_in",
};

function at(seconds: number): string {
  return new Date(Date.UTC(2026, 0, 1, 0, 0, seconds)).toISOString();
}

type SessionOverrides = Omit<Partial<SessionRecord>, "flags"> & {
  flags?: Partial<SessionFlags>;
};

function makeSession(overrides: SessionOverrides = {}): SessionRecord {
  const base: SessionRecord = {
    sessionKey: SESSION_KEY,
    chapter: 4,
    trust: 68,
    callerName: "Alex",
    endingBranch: null,
    activeConfig: CHAPTER_CONFIG[4],
    flags: {
      factCount: 2,
      opinionCaptured: true,
      calmed: false,
      escalated: false,
      endingDelivered: false,
    },
    createdAt: CHAPTER_START,
    updatedAt: "2026-01-01T00:02:00.000Z",
  };

  return {
    ...base,
    ...overrides,
    activeConfig: overrides.activeConfig ?? base.activeConfig,
    flags: { ...base.flags, ...(overrides.flags ?? {}) },
  };
}

function makeTurn(
  id: number,
  createdAt: string,
  text: string,
  overrides: Partial<Turn> = {},
): Turn {
  return {
    id,
    sessionKey: SESSION_KEY,
    chapter: 4,
    role: id % 2 === 0 ? "mira" : "caller",
    text,
    ttftMs: null,
    ttsFirstByteMs: null,
    totalTurnMs: null,
    createdAt,
    ...overrides,
  };
}

function makeEvent(
  id: number,
  type: string,
  detail: string,
  createdAt: string,
): JudgeEvent {
  return { id, sessionKey: SESSION_KEY, type, detail, createdAt };
}

function makeNode(overrides: Partial<MemoryNode> = {}): MemoryNode {
  return {
    id: 1,
    sessionKey: SESSION_KEY,
    kind: "person",
    summary: "The caller goes by Alex and works the night shift.",
    verbatim: '"It is Alex. I work nights."',
    chapter: 4,
    confidence: 0.9,
    createdAt: CHAPTER_START,
    ...overrides,
  };
}

const GATES: GateStatus[] = [
  {
    id: "caller_name",
    label: "Caller name",
    rule: "caller_name != null",
    status: "passed",
    detail: "Name captured: Alex",
  },
  {
    id: "fact_count",
    label: "One concrete fact",
    rule: "fact_count >= 1",
    status: "pending",
    detail: "2 facts captured (needs 1)",
  },
  {
    id: "opinion_captured",
    label: "Honest opinion",
    rule: "opinion_captured == true",
    status: "waiting",
    detail: "No honest opinion yet",
  },
  {
    id: "calmed_or_escalated",
    label: "Calmed or escalated",
    rule: "calmed == true OR escalated == true",
    status: "failed",
    detail: "Neither calmed nor escalated",
  },
  {
    id: "ending_delivered",
    label: "Ending delivered",
    rule: "ending_delivered == true",
    status: "waiting",
    detail: "Final decision not delivered",
  },
];

const LATENCY: LatencyStats = {
  p50: 540,
  p95: 842,
  count: 12,
  window: 200,
  lastUpdatedAt: "2026-01-01T00:02:00.000Z",
};

function makePayload(
  overrides: Partial<JudgeSessionPayload> = {},
): JudgeSessionPayload {
  return {
    session: makeSession(),
    nodes: [
      makeNode(),
      makeNode({
        id: 2,
        kind: "contradiction",
        summary:
          "The buyer says the offer expires tonight, but the letter says Friday.",
        verbatim: '"He says tonight. The letter in my hand says Friday."',
        chapter: 4,
        confidence: 0.92,
      }),
      makeNode({
        id: 3,
        kind: "place",
        summary: "Two streets from the cannery; the foghorn runs at midnight.",
        verbatim: '"I am two streets from the cannery."',
        chapter: 2,
        confidence: 0.5,
      }),
    ],
    turns: [
      makeTurn(1, at(10), "Hello?"),
      makeTurn(2, at(30), "Who did you mean to call?", {
        ttftMs: 300,
        ttsFirstByteMs: 200,
        totalTurnMs: 900,
      }),
    ],
    gates: GATES,
    events: [
      makeEvent(10, "barge_in", "caller interrupted", at(20)),
      makeEvent(11, "relay_error", "stream stalled", at(25)),
      makeEvent(12, "call_capped", "6 minute cap reached", at(35)),
      makeEvent(13, "trust_updated", "Trust set to 68", at(33)),
      makeEvent(14, "gate_passed", "caller_name: Name captured: Alex", at(40)),
    ],
    latency: LATENCY,
    judgeMode: true,
    runtime: RUNTIME,
    callState: CALL_STATE,
    ...overrides,
  };
}

function makeArgs(
  payload: JudgeSessionPayload = makePayload(),
  overrides: Partial<BuildDashboardArgs> = {},
): BuildDashboardArgs {
  return {
    sessionKey: SESSION_KEY,
    payload,
    runtime: payload.runtime,
    callState: payload.callState,
    now: NOW,
    ...overrides,
  };
}

function build(overrides: Partial<BuildDashboardArgs> = {}) {
  return buildJudgeDashboardState(makeArgs(makePayload(), overrides));
}

describe("formatCallTimer", () => {
  it("formats an active call as mm:ss", () => {
    expect(formatCallTimer(CHAPTER_START, NOW)).toBe("02:14");
  });

  it("returns 00:00 for a missing or invalid start", () => {
    expect(formatCallTimer(null, NOW)).toBe("00:00");
    expect(formatCallTimer("not-a-date", NOW)).toBe("00:00");
  });

  it("clamps a start in the future to 00:00", () => {
    expect(formatCallTimer("2026-01-01T00:10:00.000Z", NOW)).toBe("00:00");
  });
});

describe("buildJudgeDashboardState chapters and header", () => {
  it("maps the five chapters from the pacing config", () => {
    const state = build();

    expect(state.sessionKey).toBe(SESSION_KEY);
    expect(state.activeChapter).toBe(4);
    expect(state.trust).toBe(68);
    expect(state.lineLabel).toBe(
      "CALL 04 / TROUBLE | KITCHEN LANDLINE",
    );

    expect(state.chapters).toEqual(
      CHAPTERS.map((chapter) => ({
        number: `0${chapter}`,
        title: CHAPTER_TITLES[chapter].toUpperCase(),
        interruptSensitivity: CHAPTER_CONFIG[chapter].interruptSensitivity,
      })),
    );
    expect(state.chapters.map((chapter) => chapter.number)).toEqual([
      "01",
      "02",
      "03",
      "04",
      "05",
    ]);
    expect(state.chapters[3].interruptSensitivity).toBe("high");
    expect(state.chapters[0].interruptSensitivity).toBe("low");
  });

  it("uses the live call timer while the call is active", () => {
    expect(build().callTimer).toBe("02:14");
    expect(
      build({
        callState: { ...CALL_STATE, active: false },
      }).callTimer,
    ).toBe("02:00");
    expect(
      build({
        callState: { ...CALL_STATE, startedAt: null },
      }).callTimer,
    ).toBe("00:00");
    expect(build({ callState: null }).callTimer).toBe("00:00");
  });

  it("writes the fixed dashboard footer", () => {
    expect(build().footer).toEqual({
      left: "AI VOICE EXPERIENCE | TEXT TRANSCRIPT ONLY | NO AUDIO STORED | 30-DAY TEXT POLICY | STRICT ISOLATION: SESSION_UUID",
      right: "TRACK 2: THE VOICE-FIRST NPC | TWILIO VOICE AI HACKATHON",
    });
  });
});

describe("buildJudgeDashboardState gates", () => {
  it("numbers gates and maps statuses", () => {
    const state = build();

    expect(state.gates.map((gate) => gate.id)).toEqual([
      "GATE 01",
      "GATE 02",
      "GATE 03",
      "GATE 04",
      "GATE 05",
    ]);
    expect(state.gates.map((gate) => gate.status)).toEqual([
      "PASSED",
      "ACTIVE",
      "LOCKED",
      "FAILED",
      "LOCKED",
    ]);
    expect(state.gates[0].rule).toBe("caller_name != null");
    expect(state.gates[0].value).toBe("Name captured: Alex");
    expect(state.gates[4].value).toBe("Final decision not delivered");
  });
});

describe("buildJudgeDashboardState memory nodes", () => {
  it("maps ids, labels, chapters and flagged nodes", () => {
    const state = build();

    expect(state.memoryNodes).toHaveLength(3);

    const [person, contradiction, lowConfidence] = state.memoryNodes;
    expect(person.id).toBe("1");
    expect(person.kind).toBe("person");
    expect(person.label).toBe(
      "person: The caller goes by Alex and works the night shift.",
    );
    expect(person.chapter).toBe("04");
    expect(person.flagged).toBe(false);

    expect(contradiction.kind).toBe("contradiction");
    expect(contradiction.flagged).toBe(true);

    expect(lowConfidence.id).toBe("3");
    expect(lowConfidence.chapter).toBe("02");
    expect(lowConfidence.flagged).toBe(true);
  });

  it("truncates the label summary to sixty characters", () => {
    const longSummary = "a".repeat(80);
    const payload = makePayload({
      nodes: [makeNode({ summary: longSummary })],
    });
    const state = buildJudgeDashboardState(
      makeArgs(payload, { runtime: RUNTIME, callState: CALL_STATE }),
    );

    expect(state.memoryNodes[0].label).toBe(`person: ${"a".repeat(60)}`);
    expect(state.memoryNodes[0].summary).toBe(longSummary);
  });
});

describe("buildJudgeDashboardState transcript", () => {
  it("merges turns and judge events in chronological order", () => {
    const state = build();

    expect(state.transcript.map((entry) => entry.id)).toEqual([
      "t-1",
      "e-10",
      "e-11",
      "t-2",
      "e-12",
      "e-14",
    ]);
    expect(state.transcript.map((entry) => entry.timestamp)).toEqual([
      "00:00:10",
      "00:00:20",
      "00:00:25",
      "00:00:30",
      "00:00:35",
      "00:00:40",
    ]);
  });

  it("maps system event types and keeps the event detail", () => {
    const state = build();
    const events = state.transcript.filter(
      (entry) => entry.role === "system_event",
    );

    expect(events).toHaveLength(4);
    expect(events.map((entry) => entry.eventType)).toEqual([
      "BARGE_IN",
      "RECONNECT",
      "SILENCE_PROMPT",
      undefined,
    ]);
    expect(events.map((entry) => entry.text)).toEqual([
      "[00:00:20] BARGE_IN | caller interrupted",
      "[00:00:25] RELAY_ERROR | stream stalled",
      "[00:00:35] CALL_CAPPED | 6 minute cap reached",
      "[00:00:40] GATE_PASSED | caller_name: Name captured: Alex",
    ]);
  });

  it("drops unrelated judge events", () => {
    const state = build();
    expect(
      state.transcript.some((entry) => entry.text.includes("trust_updated")),
    ).toBe(false);
    expect(state.transcript.some((entry) => entry.id === "e-13")).toBe(false);
  });

  it("keeps only the most recent thirty combined entries", () => {
    const turns = Array.from({ length: 35 }, (_, index) =>
      makeTurn(index + 1, at(index), `turn ${index + 1}`),
    );
    const payload = makePayload({ turns, events: [] });
    const state = buildJudgeDashboardState(makeArgs(payload));

    expect(state.transcript).toHaveLength(30);
    expect(state.transcript[0].id).toBe("t-6");
    expect(state.transcript[29].id).toBe("t-35");
  });

  it("carries per-turn latency when it is measured", () => {
    const state = build();
    const miraTurn = state.transcript.find((entry) => entry.id === "t-2");

    expect(miraTurn?.ttftMs).toBe(300);
    expect(miraTurn?.ttsFirstByteMs).toBe(200);
  });
});

describe("buildJudgeDashboardState projected branches", () => {
  function branchesFor(trust: number, factCount: number) {
    const payload = makePayload({
      session: makeSession({ trust, flags: { factCount } }),
    });
    return buildJudgeDashboardState(makeArgs(payload)).projectedBranches;
  }

  it("projects branch a for high trust with at least three facts", () => {
    const branches = branchesFor(80, 3);
    expect(branches.map((branch) => branch.id)).toEqual([
      "branch-a",
      "branch-b",
      "branch-c",
    ]);
    expect(branches.map((branch) => branch.status)).toEqual([
      "PROJECTED",
      "STANDBY",
      "STANDBY",
    ]);
    expect(branches[0].rule).toBe(
      "TRUST >= 70 & FACTS >= 3 | Mira keeps the coastal house and references shared facts",
    );
  });

  it("does not project branch a with high trust but too few facts", () => {
    const branches = branchesFor(80, 2);
    expect(branches[0].status).toBe("STANDBY");
    expect(branches[1].status).toBe("PROJECTED");
  });

  it("projects branch b in the middle range", () => {
    const branches = branchesFor(50, 3);
    expect(branches.map((branch) => branch.status)).toEqual([
      "STANDBY",
      "PROJECTED",
      "STANDBY",
    ]);
    expect(branches[1].rule).toBe(
      "TRUST 40-69 or fewer than 3 facts | Mira postpones the sale",
    );
  });

  it("projects branch c below forty trust", () => {
    const branches = branchesFor(39, 5);
    expect(branches.map((branch) => branch.status)).toEqual([
      "STANDBY",
      "STANDBY",
      "PROJECTED",
    ]);
    expect(branches[2].rule).toBe(
      "TRUST < 40 | Mira signs the sale papers flatly",
    );
  });
});

describe("buildJudgeDashboardState latency", () => {
  it("reports null TTFT and TTS when no turn measured them", () => {
    const payload = makePayload({
      turns: [
        makeTurn(1, at(10), "Hello?"),
        makeTurn(2, at(20), "Hold on.", {
          totalTurnMs: 500,
        }),
      ],
    });
    const state = buildJudgeDashboardState(makeArgs(payload));

    expect(state.latency.p50TurnMs).toBe(500);
    expect(state.latency.p95TurnMs).toBe(500);
    expect(state.latency.llmTtftMs).toBeNull();
    expect(state.latency.ttsFirstByteMs).toBeNull();
    expect(state.latency.relayJitterMs).toBeNull();
    expect(state.latency.streamCodec).toBe("PCMU");
    expect(state.latency.histogram).toEqual([120]);
  });

  it("averages measured TTFT and positive TTS values", () => {
    const payload = makePayload({
      turns: [
        makeTurn(1, at(10), "One", {
          ttftMs: 100,
          ttsFirstByteMs: 0,
          totalTurnMs: 500,
        }),
        makeTurn(2, at(20), "Two", {
          ttftMs: 300,
          ttsFirstByteMs: 50,
          totalTurnMs: 700,
        }),
        makeTurn(3, at(30), "Three", {
          ttsFirstByteMs: 150,
        }),
      ],
    });
    const state = buildJudgeDashboardState(makeArgs(payload));

    expect(state.latency.llmTtftMs).toBe(200);
    expect(state.latency.ttsFirstByteMs).toBe(100);
    expect(state.latency.histogram).toEqual([86, 120]);
  });

  it("keeps the last twenty-four finite total turn samples", () => {
    const turns = Array.from({ length: 30 }, (_, index) =>
      makeTurn(index + 1, at(index), `turn ${index + 1}`, {
        totalTurnMs: (index + 1) * 10,
      }),
    );
    const payload = makePayload({ turns });
    const state = buildJudgeDashboardState(makeArgs(payload));

    expect(state.latency.histogram).toHaveLength(24);
    expect(state.latency.histogram[0]).toBe(28);
    expect(state.latency.histogram[23]).toBe(120);
  });

  it("ignores non-finite total turn samples", () => {
    const payload = makePayload({
      turns: [
        makeTurn(1, at(10), "One", { totalTurnMs: 400 }),
        makeTurn(2, at(20), "Two", { totalTurnMs: Number.NaN }),
        makeTurn(3, at(30), "Three", { totalTurnMs: 600 }),
      ],
    });
    const state = buildJudgeDashboardState(makeArgs(payload));

    expect(state.latency.histogram).toEqual([80, 120]);
  });
});

describe("buildJudgeDashboardState relay status", () => {
  it("reports configured providers with their live labels", () => {
    const state = build();

    expect(state.relayStatus).toEqual([
      { label: "TWILIO RELAY: CONFIGURED", active: true },
      { label: "LLM: GEMINI 3.5 FLASH-LITE", active: true },
      { label: "TTS: ElevenLabs", active: true },
      { label: "PROVIDERS: LIVE", active: true },
      { label: "INTERRUPT: HIGH", active: true },
      { label: "PERSISTENCE: SQLITE (WAL)", active: true },
    ]);
  });

  it("marks Twilio and mock LLM as inactive", () => {
    const runtime: DashboardRuntimeInfo = {
      llmMode: "mock",
      ttsProvider: "None",
      twilioConfigured: false,
      relayConfigured: false,
      simulated: true,
    };
    const state = build({ runtime });

    expect(state.relayStatus[0]).toEqual({
      label: "TWILIO RELAY: NOT CONFIGURED",
      active: false,
    });
    expect(state.relayStatus[1]).toEqual({
      label: "LLM: MOCK",
      active: false,
    });
    expect(state.relayStatus[2]).toEqual({
      label: "TTS: None",
      active: false,
    });
    expect(state.relayStatus[3]).toEqual({
      label: "PROVIDERS: SIMULATED",
      active: false,
    });
  });

  it("labels the OpenAI fallback", () => {
    const runtime: DashboardRuntimeInfo = {
      ...RUNTIME,
      llmMode: "openai",
    };
    const state = build({ runtime });

    expect(state.relayStatus[1]).toEqual({
      label: "LLM: GPT-4O-MINI",
      active: true,
    });
  });
});

describe("buildJudgeDashboardState token budget", () => {
  it("stays inside the 0..1800 budget", () => {
    const state = build();
    expect(state.tokenBudget.limit).toBe(1800);
    expect(Number.isInteger(state.tokenBudget.used)).toBe(true);
    expect(state.tokenBudget.used).toBeGreaterThanOrEqual(0);
    expect(state.tokenBudget.used).toBeLessThanOrEqual(1800);
  });

  it("is zero for an empty session", () => {
    const payload = makePayload({ nodes: [], turns: [] });
    const state = buildJudgeDashboardState(makeArgs(payload));
    expect(state.tokenBudget.used).toBe(0);
  });

  it("caps a very large session at the limit", () => {
    const huge = "x".repeat(10_000);
    const payload = makePayload({
      nodes: [
        makeNode({ summary: huge, verbatim: huge }),
        makeNode({ id: 2, summary: huge, verbatim: huge }),
      ],
      turns: [makeTurn(1, at(10), huge)],
    });
    const state = buildJudgeDashboardState(makeArgs(payload));
    expect(state.tokenBudget.used).toBe(1800);
  });
});

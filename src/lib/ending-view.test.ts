import { describe, expect, it } from "vitest";
import { CHAPTER_CONFIG, endingFor } from "./state-machine";
import { buildEndingView } from "./ending-view";
import type {
  CallStateRecord,
  JudgeEvent,
  MemoryNode,
  SessionFlags,
  SessionRecord,
  Turn,
} from "./types";

const EPILOGUE =
  "Hi. It is Mira. You have reached the house. The mailbox is fine. Take care.";

const BASE_FLAGS: SessionFlags = {
  factCount: 0,
  opinionCaptured: true,
  calmed: true,
  escalated: false,
  endingDelivered: false,
};

function makeSession(args: {
  session?: Partial<SessionRecord>;
  flags?: Partial<SessionFlags>;
} = {}): SessionRecord {
  const base: SessionRecord = {
    sessionKey: "client:web_test",
    chapter: 5,
    trust: 50,
    callerName: "Alex",
    endingBranch: null,
    activeConfig: CHAPTER_CONFIG[5],
    flags: { ...BASE_FLAGS },
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  return {
    ...base,
    ...(args.session ?? {}),
    activeConfig: args.session?.activeConfig ?? base.activeConfig,
    flags: { ...base.flags, ...(args.flags ?? {}) },
  };
}

function makeNode(id: number, overrides: Partial<MemoryNode> = {}): MemoryNode {
  return {
    id,
    sessionKey: "client:web_test",
    kind: "place",
    summary: `Summary ${id}`,
    verbatim: `"Quote ${id}"`,
    chapter: 5,
    confidence: 0.8,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeEvent(id: number, type: string): JudgeEvent {
  return {
    id,
    sessionKey: "client:web_test",
    type,
    detail: `${type} ${id}`,
    createdAt: "2026-01-01T00:00:00.000Z",
  };
}

function makeCallState(overrides: Partial<CallStateRecord> = {}): CallStateRecord {
  return {
    sessionKey: "client:web_test",
    active: false,
    startedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:01:23.000Z",
    lastEvent: null,
    ...overrides,
  };
}

function viewOf(args: {
  session?: SessionRecord;
  nodes?: MemoryNode[];
  turns?: Turn[];
  events?: JudgeEvent[];
  callState?: CallStateRecord | null;
} = {}) {
  return buildEndingView({
    session: args.session ?? makeSession(),
    nodes: args.nodes ?? [],
    turns: args.turns ?? [],
    events: args.events ?? [],
    callState: args.callState ?? null,
    epilogue: EPILOGUE,
  });
}

describe("buildEndingView branch mapping", () => {
  it("maps all three delivered branches to their display codes and rules", () => {
    const cases = [
      {
        id: "high_trust" as const,
        code: "BRANCH A" as const,
        condition: "TRUST >= 70 AND FACT_COUNT >= 3",
        trust: 82,
        factCount: 4,
      },
      {
        id: "middle" as const,
        code: "BRANCH B" as const,
        condition: "40 <= TRUST < 70 OR FACT_COUNT < 3",
        trust: 50,
        factCount: 3,
      },
      {
        id: "low_trust" as const,
        code: "BRANCH C" as const,
        condition: "TRUST < 40",
        trust: 22,
        factCount: 1,
      },
    ];

    for (const item of cases) {
      const view = viewOf({
        session: makeSession({
          session: { endingBranch: item.id, trust: item.trust },
          flags: { factCount: item.factCount, endingDelivered: true },
        }),
      });

      expect(view.delivered).toBe(true);
      expect(view.branch.id).toBe(item.id);
      expect(view.branch.code).toBe(item.code);
      expect(view.branch.condition).toBe(item.condition);
      expect(view.branch.title).toBe(endingFor(item.id).title);
      expect(view.branch.summary).toBe(endingFor(item.id).description);
      expect(view.branch.delivered).toBe(true);
      expect(view.branch.projected).toBe(false);
      expect(view.branches.map((branch) => branch.id)).toEqual([
        "high_trust",
        "middle",
        "low_trust",
      ]);
      expect(view.branches.filter((branch) => branch.delivered)).toHaveLength(1);
    }
  });

  it("projects the middle branch when trust is high but fewer than 3 facts", () => {
    const view = viewOf({
      session: makeSession({
        session: { endingBranch: null, trust: 90 },
        flags: { factCount: 2, endingDelivered: true },
      }),
    });

    expect(view.branch.id).toBe("middle");
    expect(view.branch.code).toBe("BRANCH B");
    expect(view.branch.projected).toBe(true);
    expect(view.delivered).toBe(false);
    expect(view.branches.filter((branch) => branch.projected)).toHaveLength(1);
    expect(view.branches.every((branch) => branch.delivered === false)).toBe(true);
  });

  it("does not project when a stored branch exists but was not delivered", () => {
    const view = viewOf({
      session: makeSession({
        session: { endingBranch: "low_trust", trust: 20 },
        flags: { factCount: 1, endingDelivered: false },
      }),
    });

    expect(view.delivered).toBe(false);
    expect(view.branch.id).toBe("low_trust");
    expect(view.branch.projected).toBe(false);
    expect(view.branch.delivered).toBe(false);
  });

  it("treats a stored branch as delivered only when the flag is true", () => {
    const delivered = viewOf({
      session: makeSession({
        session: { endingBranch: "high_trust", trust: 75 },
        flags: { factCount: 3, endingDelivered: true },
      }),
    });
    const flagMissing = viewOf({
      session: makeSession({
        session: { endingBranch: "high_trust", trust: 75 },
        flags: { factCount: 3, endingDelivered: false },
      }),
    });

    expect(delivered.delivered).toBe(true);
    expect(flagMissing.delivered).toBe(false);
    expect(flagMissing.branch.delivered).toBe(false);
  });
});

describe("buildEndingView evidence", () => {
  it("maps real memory nodes and prefers the highest confidence", () => {
    const nodes = [
      makeNode(1, { kind: "person", summary: "Alex works nights", confidence: 0.4 }),
      makeNode(2, { kind: "place", summary: "Near the cannery", confidence: 0.95 }),
      makeNode(3, { kind: "promise", summary: "Call back tomorrow", confidence: 0.7 }),
      makeNode(4, { kind: "object", summary: "Tide chart", confidence: 0.99 }),
      makeNode(5, { kind: "contradiction", summary: "Friday letter", confidence: 0.5 }),
      makeNode(6, { kind: "place", summary: "Foghorn at midnight", confidence: 0.85 }),
      makeNode(7, { kind: "person", summary: "Erik kept charts", confidence: 0.65 }),
    ];

    const view = viewOf({ nodes });
    expect(view.evidence).toHaveLength(6);
    expect(view.evidence.map((item) => item.id)).toEqual([
      "4",
      "2",
      "6",
      "3",
      "7",
      "5",
    ]);
    expect(view.evidence[0]).toEqual({
      id: "4",
      kind: "object",
      header: "object: Tide chart",
      quote: "Quote 4",
      meta: "CH. 5 | CONFIDENCE 0.99",
    });
  });

  it("keeps the node chapter and two-decimal confidence in the meta line", () => {
    const view = viewOf({
      nodes: [makeNode(9, { chapter: 2, confidence: 0.8 })],
    });
    expect(view.evidence[0].meta).toBe("CH. 2 | CONFIDENCE 0.80");
  });

  it("strips only a matching pair of surrounding straight quotes from verbatim", () => {
    const paired = viewOf({
      nodes: [makeNode(1, { verbatim: "\"I'm Alex.\"" })],
    });
    const unquoted = viewOf({
      nodes: [makeNode(2, { verbatim: "I am Alex." })],
    });
    const halfQuoted = viewOf({
      nodes: [makeNode(3, { verbatim: "\"half quote" })],
    });

    expect(paired.evidence[0].quote).toBe("I'm Alex.");
    expect(unquoted.evidence[0].quote).toBe("I am Alex.");
    expect(halfQuoted.evidence[0].quote).toBe("\"half quote");
  });

  it("returns no evidence when no nodes exist", () => {
    expect(viewOf().evidence).toEqual([]);
  });
});

describe("buildEndingView session facts", () => {
  it("formats the call duration from call state start to last update", () => {
    const view = viewOf({ callState: makeCallState() });
    expect(view.callDuration).toBe("01:23");
  });

  it("returns null duration when the call start is unknown", () => {
    const view = viewOf({ callState: makeCallState({ startedAt: null }) });
    expect(view.callDuration).toBeNull();
    expect(viewOf().callDuration).toBeNull();
  });

  it("counts barge-in events only", () => {
    const view = viewOf({
      events: [
        makeEvent(1, "barge_in"),
        makeEvent(2, "trust_updated"),
        makeEvent(3, "barge_in"),
        makeEvent(4, "gate_passed"),
        makeEvent(5, "barge_in"),
      ],
    });
    expect(view.bargeInCount).toBe(3);
  });

  it("reports real session counts and never fabricates echoed facts", () => {
    const session = makeSession({
      session: { endingBranch: "middle", trust: 54 },
      flags: { factCount: 2, endingDelivered: true },
    });
    const view = viewOf({
      session,
      nodes: [makeNode(1), makeNode(2)],
      events: [],
    });

    expect(view.nodeCount).toBe(2);
    expect(view.factCount).toBe(2);
    expect(view.trust).toBe(54);
    expect(view.chapter).toBe(5);
    expect(view.callDuration).toBeNull();
    expect(view.bargeInCount).toBe(0);
    expect(view.epilogue).toBe(EPILOGUE);

    const record = view as unknown as Record<string, unknown>;
    expect("factsEchoed" in record).toBe(false);
    expect(JSON.stringify(view).toLowerCase()).not.toContain("facts echoed");
  });
});

/**
 * Chapter pacing, transition gates, trust and endings.
 *
 * Pure functions only. No database access and no environment reads, so the
 * relay, API routes and tests can share exactly the same rules.
 */

import { CHAPTERS } from "./types";
import type {
  ActiveConfig,
  ChapterNumber,
  EndingBranch,
  EndingResult,
  GateId,
  GateStatus,
  GateStatusValue,
  JudgeSeedVariant,
  MemoryKind,
  MemoryNodeInput,
  SessionFlags,
  SessionRecord,
} from "./types";

const TTS_PROVIDER = "ElevenLabs";

export const CHAPTER_CONFIG: Record<ChapterNumber, ActiveConfig> = {
  1: {
    interruptSensitivity: "low",
    ttsProvider: TTS_PROVIDER,
    voiceTier: "demo",
    llmProvider: "gemini",
    maxSentences: 3,
  },
  2: {
    interruptSensitivity: "low",
    ttsProvider: TTS_PROVIDER,
    voiceTier: "demo",
    llmProvider: "gemini",
    maxSentences: 3,
  },
  3: {
    interruptSensitivity: "low",
    ttsProvider: TTS_PROVIDER,
    voiceTier: "demo",
    llmProvider: "gemini",
    maxSentences: 3,
  },
  4: {
    interruptSensitivity: "high",
    ttsProvider: TTS_PROVIDER,
    voiceTier: "demo",
    llmProvider: "gemini",
    maxSentences: 2,
  },
  5: {
    interruptSensitivity: "low",
    ttsProvider: TTS_PROVIDER,
    voiceTier: "demo",
    llmProvider: "gemini",
    maxSentences: 4,
  },
};

export const ENDING_ORDER: EndingBranch[] = ["high_trust", "middle", "low_trust"];

export function clampTrust(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function applyTrustDelta(session: SessionRecord, delta: number): SessionRecord {
  return {
    ...session,
    trust: clampTrust(session.trust + delta),
  };
}

interface GateCheck {
  id: GateId;
  label: string;
  rule: string;
  passed: boolean;
  detail: string;
}

function gateChecks(session: SessionRecord): GateCheck[] {
  const callerName = session.callerName ? session.callerName.trim() : "";
  const { flags } = session;

  return [
    {
      id: "caller_name",
      label: "Caller name",
      rule: "caller_name != null",
      passed: callerName.length > 0,
      detail: callerName.length > 0 ? `Name captured: ${callerName}` : "Name not captured yet",
    },
    {
      id: "fact_count",
      label: "One concrete fact",
      rule: "fact_count >= 1",
      passed: flags.factCount >= 1,
      detail: `${flags.factCount} fact${flags.factCount === 1 ? "" : "s"} captured (needs 1)`,
    },
    {
      id: "opinion_captured",
      label: "Honest opinion",
      rule: "opinion_captured == true",
      passed: flags.opinionCaptured,
      detail: flags.opinionCaptured ? "Opinion captured" : "No honest opinion yet",
    },
    {
      id: "calmed_or_escalated",
      label: "Calmed or escalated",
      rule: "calmed == true OR escalated == true",
      passed: flags.calmed || flags.escalated,
      detail: flags.calmed
        ? "Caller calmed the moment"
        : flags.escalated
          ? "Moment escalated"
          : "Neither calmed nor escalated",
    },
    {
      id: "ending_delivered",
      label: "Ending delivered",
      rule: "ending_delivered == true",
      passed: flags.endingDelivered,
      detail: flags.endingDelivered
        ? `Ending delivered: ${session.endingBranch ?? "unresolved"}`
        : "Final decision not delivered",
    },
  ];
}

export function gatesFor(session: SessionRecord): GateStatus[] {
  const currentIndex = session.chapter - 1;
  const checks = gateChecks(session);

  return checks.map((check, index) => {
    let status: GateStatusValue;
    if (index < currentIndex) {
      status = "passed";
    } else if (index === currentIndex) {
      status = check.passed ? "passed" : "pending";
    } else {
      status = "waiting";
    }

    return {
      id: check.id,
      label: check.label,
      rule: check.rule,
      status,
      detail: check.detail,
    };
  });
}

export function nextChapter(session: SessionRecord): ChapterNumber {
  const index = CHAPTERS.indexOf(session.chapter);
  const nextIndex = Math.min(index + 1, CHAPTERS.length - 1);
  return CHAPTERS[nextIndex];
}

export function advanceIfEligible(session: SessionRecord): {
  session: SessionRecord;
  advanced: boolean;
} {
  const currentGate = gatesFor(session)[session.chapter - 1];

  if (session.chapter === 5) {
    if (currentGate.status !== "passed") {
      return { session, advanced: false };
    }
    return {
      session: {
        ...session,
        endingBranch: resolveEnding(session.trust, session.flags.factCount),
      },
      advanced: false,
    };
  }

  if (currentGate.status !== "passed") {
    return { session, advanced: false };
  }

  const chapter = nextChapter(session);
  return {
    session: {
      ...session,
      chapter,
      activeConfig: CHAPTER_CONFIG[chapter],
    },
    advanced: true,
  };
}

export function resolveEnding(trust: number, factCount: number): EndingBranch {
  if (trust >= 70 && factCount >= 3) return "high_trust";
  if (trust < 40) return "low_trust";
  return "middle";
}

export function endingFor(branch: EndingBranch): EndingResult {
  switch (branch) {
    case "high_trust":
      return {
        branch,
        title: "She keeps the house",
        condition: "trust >= 70 and at least 3 facts",
        description:
          "Mira keeps the house, quotes two things you told her back to you, and takes her father's name off the mailbox. The line goes quiet in a way that feels finished.",
      };
    case "low_trust":
      return {
        branch,
        title: "She signs the sale papers",
        condition: "trust < 40",
        description:
          "Mira signs without argument. She is polite, distant, and thanks you for the calls before the door closes on the friendship.",
      };
    case "middle":
    default:
      return {
        branch: "middle",
        title: "She postpones the sale",
        condition: "40 <= trust < 70, or fewer than 3 facts",
        description:
          "Mira tells the buyer she needs more time. She cannot explain why, except that talking to a stranger made the empty house feel less empty.",
      };
  }
}

type SeedNode = Omit<MemoryNodeInput, "sessionKey">;

function seedNode(
  kind: MemoryKind,
  summary: string,
  verbatim: string,
  chapter: ChapterNumber,
  confidence = 0.8,
): SeedNode {
  return { kind, summary, verbatim, chapter, confidence };
}

function isFactNode(node: SeedNode): boolean {
  return node.kind !== "person" && (node.confidence ?? 0.8) >= 0.5;
}

const CALLER_NAME = "Alex";

function callerNode(chapter: ChapterNumber): SeedNode {
  return seedNode(
    "person",
    `The caller goes by ${CALLER_NAME} and works the night shift.`,
    `"It's ${CALLER_NAME}. I work nights, so I'm up anyway."`,
    chapter,
    0.9,
  );
}

function fatherNode(chapter: ChapterNumber): SeedNode {
  return seedNode(
    "person",
    "Mira's late father, Erik, kept a tide chart inside his desk.",
    '"Erik never threw a chart away. He wrote on all of them."',
    chapter,
    0.85,
  );
}

function canneryNode(chapter: ChapterNumber): SeedNode {
  return seedNode(
    "place",
    "The caller lives two streets from the cannery; the foghorn runs at midnight.",
    '"I am two streets from the cannery. The horn goes off at midnight."',
    chapter,
  );
}

function promiseNode(chapter: ChapterNumber): SeedNode {
  return seedNode(
    "promise",
    "The caller promised to ring back the next evening.",
    '"I will call you back tomorrow. Same time, if the line still works."',
    chapter,
    0.75,
  );
}

function mailboxNode(chapter: ChapterNumber): SeedNode {
  return seedNode(
    "promise",
    "Mira said she would finally take her father's name off the mailbox.",
    '"The name on that box is his. I think it is time it came down."',
    chapter,
    0.9,
  );
}

function contradictionNode(chapter: ChapterNumber): SeedNode {
  return seedNode(
    "contradiction",
    "The buyer says the offer expires tonight, but the letter says Friday.",
    '"He says tonight. The letter in my hand says Friday. One of them is lying."',
    chapter,
    0.7,
  );
}

function tideChartNode(chapter: ChapterNumber): SeedNode {
  return seedNode(
    "object",
    "A cryptic note from the father's desk mentions a tide chart and page eleven.",
    '"Find the tide chart. Page eleven. Do not let the buyer see it."',
    chapter,
    0.85,
  );
}

const DEFAULT_NODES: Record<ChapterNumber, SeedNode[]> = {
  1: [],
  2: [callerNode(2), canneryNode(2)],
  3: [callerNode(3), canneryNode(3), promiseNode(3)],
  4: [callerNode(4), canneryNode(4), contradictionNode(4)],
  5: [callerNode(5), fatherNode(5), canneryNode(5), tideChartNode(5)],
};

const HIGH_TRUST_NODES: SeedNode[] = [
  callerNode(5),
  fatherNode(5),
  canneryNode(5),
  tideChartNode(5),
  mailboxNode(5),
  contradictionNode(5),
];

const LOW_TRUST_NODES: SeedNode[] = [callerNode(5), canneryNode(5)];

const DEFAULT_TRUST: Record<ChapterNumber, number> = {
  1: 10,
  2: 25,
  3: 40,
  4: 55,
  5: 58,
};

const DEFAULT_FLAGS: Record<ChapterNumber, Omit<SessionFlags, "factCount">> = {
  1: {
    opinionCaptured: false,
    calmed: false,
    escalated: false,
    endingDelivered: false,
  },
  2: {
    opinionCaptured: false,
    calmed: false,
    escalated: false,
    endingDelivered: false,
  },
  3: {
    opinionCaptured: false,
    calmed: false,
    escalated: false,
    endingDelivered: false,
  },
  4: {
    opinionCaptured: true,
    calmed: false,
    escalated: false,
    endingDelivered: false,
  },
  5: {
    opinionCaptured: true,
    calmed: true,
    escalated: false,
    endingDelivered: false,
  },
};

export function judgePreset(
  chapter: ChapterNumber,
  variant: JudgeSeedVariant,
): {
  trust: number;
  flags: SessionFlags;
  nodes: SeedNode[];
} {
  let trust = DEFAULT_TRUST[chapter];
  let nodes = DEFAULT_NODES[chapter];

  if (variant === "high_trust") {
    trust = 82;
    nodes = HIGH_TRUST_NODES;
  } else if (variant === "low_trust") {
    trust = 22;
    nodes = LOW_TRUST_NODES;
  }

  const factCount = nodes.filter(isFactNode).length;
  const flags: SessionFlags = {
    ...DEFAULT_FLAGS[chapter],
    factCount,
  };

  return {
    trust,
    flags,
    nodes: nodes.map((node) => ({ ...node })),
  };
}

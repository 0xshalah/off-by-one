/**
 * Maps the live judge session payload onto the presentational dashboard state.
 *
 * Pure functions only. The adapter never reads the database, the clock or the
 * environment; callers pass `now` so the same payload always produces the same
 * view (apart from the call timer).
 */

import type {
  GateStatus as DashboardGateStatus,
  JudgeDashboardState,
  LatencyTelemetry,
  MemoryNode as DashboardMemoryNode,
  ProjectedBranch,
  RelayStatusItem,
  TranscriptTurn,
  TransitionGate,
} from "@/components/dashboard/dashboard.types";
import { CHAPTER_CONFIG, resolveEnding } from "@/lib/state-machine";
import {
  CHAPTERS,
  CHAPTER_TITLES,
  type CallStateRecord,
  type DashboardRuntimeInfo,
  type GateStatusValue,
  type JudgeSessionPayload,
  type Turn,
} from "@/lib/types";

export interface BuildDashboardArgs {
  sessionKey: string;
  payload: JudgeSessionPayload;
  runtime: DashboardRuntimeInfo;
  callState: CallStateRecord | null;
  now?: Date;
}

const TOKEN_LIMIT = 1800;
const TOKEN_CHARS_PER_TOKEN = 4;
const MAX_TRANSCRIPT_ENTRIES = 30;
const MAX_HISTOGRAM_SAMPLES = 24;
const TOKEN_TURN_WINDOW = 12;
const STALE_CALL_MS = 60_000;

const TRANSCRIPT_EVENT_TYPES: ReadonlySet<string> = new Set([
  "barge_in",
  "relay_error",
  "call_cap_warning",
  "call_silence_hangup",
  "call_capped",
  "chapter_advanced",
  "ending_delivered",
  "gate_passed",
]);

const FOOTER_LEFT =
  "AI VOICE EXPERIENCE | TEXT TRANSCRIPT ONLY | NO AUDIO STORED | 30-DAY TEXT POLICY | STRICT ISOLATION: SESSION_UUID";
const FOOTER_RIGHT =
  "TRACK 2: THE VOICE-FIRST NPC | TWILIO VOICE AI HACKATHON";

const GATE_STATUS_MAP: Record<GateStatusValue, DashboardGateStatus> = {
  passed: "PASSED",
  pending: "ACTIVE",
  waiting: "LOCKED",
  failed: "FAILED",
};

function pad2(value: number): string {
  return value.toString().padStart(2, "0");
}

function clockOf(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "--:--:--"
    : parsed.toISOString().slice(11, 19);
}

function epochOf(value: string): number {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
}

function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  const total = values.reduce((sum, value) => sum + value, 0);
  return Math.round(total / values.length);
}

/** Nearest-rank percentile over the finite samples. */
function percentile(values: number[], p: number): number {
  const sorted = values.filter(isFiniteNumber).sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length - 1, Math.max(0, rank - 1))];
}

/**
 * Formats the live call duration as mm:ss. A missing or invalid start, or a
 * start in the future, renders as 00:00.
 */
export function formatCallTimer(startedAt: string | null, now: Date): string {
  if (!startedAt) return "00:00";
  const start = new Date(startedAt);
  const nowMs = now.getTime();
  if (Number.isNaN(start.getTime()) || !Number.isFinite(nowMs)) return "00:00";

  const elapsedMs = Math.max(0, nowMs - start.getTime());
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${pad2(minutes)}:${pad2(seconds)}`;
}

/** Formats a finished call as mm:ss from its start to its last update. */
export function formatCallDuration(
  startedAt: string | null,
  endedAt: string | null,
): string {
  if (!startedAt || !endedAt) return "00:00";
  const start = Date.parse(startedAt);
  const end = Date.parse(endedAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return "00:00";
  }
  const totalSeconds = Math.floor((end - start) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${pad2(minutes)}:${pad2(seconds)}`;
}

function eventTypeFor(type: string): TranscriptTurn["eventType"] {
  switch (type) {
    case "barge_in":
      return "BARGE_IN";
    case "relay_error":
      return "RECONNECT";
    case "call_cap_warning":
    case "call_silence_hangup":
    case "call_capped":
      return "SILENCE_PROMPT";
    default:
      return undefined;
  }
}

interface TimedTranscriptEntry {
  at: number;
  entry: TranscriptTurn;
}

function turnEntry(turn: Turn): TimedTranscriptEntry {
  const entry: TranscriptTurn = {
    id: `t-${turn.id}`,
    timestamp: clockOf(turn.createdAt),
    role: turn.role,
    text: turn.text,
  };

  if (isFiniteNumber(turn.ttftMs)) {
    entry.ttftMs = turn.ttftMs;
  }
  if (isFiniteNumber(turn.ttsFirstByteMs) && turn.ttsFirstByteMs > 0) {
    entry.ttsFirstByteMs = turn.ttsFirstByteMs;
  }

  return { at: epochOf(turn.createdAt), entry };
}

function buildTranscript(payload: JudgeSessionPayload): TranscriptTurn[] {
  const entries: TimedTranscriptEntry[] = payload.turns.map(turnEntry);

  for (const event of payload.events) {
    if (!TRANSCRIPT_EVENT_TYPES.has(event.type)) continue;

    const timestamp = clockOf(event.createdAt);
    const entry: TranscriptTurn = {
      id: `e-${event.id}`,
      timestamp,
      role: "system_event",
      text: `[${timestamp}] ${event.type.toUpperCase()} | ${event.detail}`,
    };

    const eventType = eventTypeFor(event.type);
    if (eventType) {
      entry.eventType = eventType;
    }

    entries.push({ at: epochOf(event.createdAt), entry });
  }

  return entries
    .sort((a, b) => a.at - b.at)
    .slice(-MAX_TRANSCRIPT_ENTRIES)
    .map((item) => item.entry);
}

function buildMemoryNodes(payload: JudgeSessionPayload): DashboardMemoryNode[] {
  return payload.nodes.map((node) => ({
    id: String(node.id),
    kind: node.kind,
    label: `${node.kind}: ${node.summary.slice(0, 60)}`,
    summary: node.summary,
    verbatim: node.verbatim,
    confidence: node.confidence,
    chapter: pad2(node.chapter),
    flagged: node.kind === "contradiction" || node.confidence < 0.6,
  }));
}

function buildGates(payload: JudgeSessionPayload): TransitionGate[] {
  return payload.gates.map((gate, index) => ({
    id: `GATE ${pad2(index + 1)}`,
    rule: gate.rule,
    status: GATE_STATUS_MAP[gate.status],
    value: gate.detail,
  }));
}

function buildTokenBudget(payload: JudgeSessionPayload): {
  used: number;
  limit: number;
} {
  const nodeChars = payload.nodes.reduce(
    (total, node) => total + node.summary.length + node.verbatim.length,
    0,
  );
  const turnChars = payload.turns
    .slice(-TOKEN_TURN_WINDOW)
    .reduce((total, turn) => total + turn.text.length, 0);

  const used = Math.round((nodeChars + turnChars) / TOKEN_CHARS_PER_TOKEN);
  return {
    used: Math.max(0, Math.min(TOKEN_LIMIT, used)),
    limit: TOKEN_LIMIT,
  };
}

function buildLatency(
  payload: JudgeSessionPayload,
  runtime: DashboardRuntimeInfo,
): LatencyTelemetry {
  const ttftSamples: number[] = [];
  const ttsSamples: number[] = [];
  const totals: number[] = [];

  for (const turn of payload.turns) {
    if (isFiniteNumber(turn.ttftMs)) {
      ttftSamples.push(turn.ttftMs);
    }
    if (isFiniteNumber(turn.ttsFirstByteMs) && turn.ttsFirstByteMs > 0) {
      ttsSamples.push(turn.ttsFirstByteMs);
    }
    if (isFiniteNumber(turn.totalTurnMs)) {
      totals.push(turn.totalTurnMs);
    }
  }

  const recentTotals = totals.slice(-MAX_HISTOGRAM_SAMPLES);
  const maxTotal = recentTotals.reduce((max, value) => Math.max(max, value), 0);

  // The dashboard renders bars against a 0-120 scale. Normalize the raw turn
  // durations so live samples remain readable instead of clamping at 100%.
  const histogram =
    maxTotal > 0
      ? recentTotals.map((value) => Math.round((value / maxTotal) * 120))
      : [];

  return {
    p50TurnMs: totals.length > 0 ? percentile(totals, 50) : null,
    p95TurnMs: totals.length > 0 ? percentile(totals, 95) : null,
    sampleCount: totals.length,
    llmTtftMs: average(ttftSamples),
    ttsFirstByteMs: average(ttsSamples),
    relayJitterMs: null,
    streamCodec: runtime.simulated ? "TEXT" : "PCMU",
    histogram,
  };
}

function buildProjectedBranches(
  payload: JudgeSessionPayload,
): ProjectedBranch[] {
  const ending = resolveEnding(
    payload.session.trust,
    payload.session.flags.factCount,
  );

  return [
    {
      id: "branch-a",
      code: "BRANCH A: Keeps the House",
      rule: "TRUST >= 70 & FACTS >= 3 | Mira keeps the coastal house and references shared facts",
      status: ending === "high_trust" ? "PROJECTED" : "STANDBY",
    },
    {
      id: "branch-b",
      code: "BRANCH B: Postpones Sale",
      rule: "TRUST 40-69 or fewer than 3 facts | Mira postpones the sale",
      status: ending === "middle" ? "PROJECTED" : "STANDBY",
    },
    {
      id: "branch-c",
      code: "BRANCH C: Signs Flatly",
      rule: "TRUST < 40 | Mira signs the sale papers flatly",
      status: ending === "low_trust" ? "PROJECTED" : "STANDBY",
    },
  ];
}

function llmLabel(mode: DashboardRuntimeInfo["llmMode"]): string {
  switch (mode) {
    case "runcomputer":
      return "RUNCOMPUTER DEEPSEEK V4.1 FLASH";
    case "gemini":
      return "GEMINI 3.5 FLASH-LITE";
    case "openai":
      return "GPT-4O-MINI";
    case "mock":
    default:
      return "MOCK";
  }
}

function buildRelayStatus(
  payload: JudgeSessionPayload,
  runtime: DashboardRuntimeInfo,
): RelayStatusItem[] {
  return [
    {
      label: `TWILIO RELAY: ${
        runtime.twilioConfigured ? "CONFIGURED" : "NOT CONFIGURED"
      }`,
      active: runtime.twilioConfigured,
    },
    {
      label: `LLM: ${llmLabel(runtime.llmMode)}`,
      active: runtime.llmMode !== "mock",
    },
    {
      label: `TTS: ${runtime.ttsProvider}`,
      active: runtime.twilioConfigured,
    },
    {
      label: `PROVIDERS: ${runtime.simulated ? "SIMULATED" : "LIVE"}`,
      active: !runtime.simulated,
    },
    {
      label: `INTERRUPT: ${payload.session.activeConfig.interruptSensitivity.toUpperCase()}`,
      active: true,
    },
    {
      label: "PERSISTENCE: SQLITE (WAL)",
      active: true,
    },
  ];
}

export function buildJudgeDashboardState(
  args: BuildDashboardArgs,
): JudgeDashboardState {
  const { sessionKey, payload, runtime, callState } = args;
  const now = args.now ?? new Date();
  const { session } = payload;

  const updatedMs = callState?.updatedAt
    ? Date.parse(callState.updatedAt)
    : Number.NaN;
  const stale =
    Boolean(callState?.active) &&
    Number.isFinite(updatedMs) &&
    now.getTime() - updatedMs > STALE_CALL_MS;
  const callActive = Boolean(callState?.active) && !stale;
  const callStatus: JudgeDashboardState["callStatus"] = callActive
    ? "active"
    : callState
      ? "ended"
      : "none";
  const callTimer = callActive
    ? formatCallTimer(callState?.startedAt ?? null, now)
    : callState
      ? formatCallDuration(callState.startedAt, callState.updatedAt)
      : "00:00";

  return {
    sessionKey,
    activeChapter: session.chapter,
    callTimer,
    callActive,
    callStatus,
    lineLabel: `CALL 0${session.chapter} / ${CHAPTER_TITLES[
      session.chapter
    ].toUpperCase()} | KITCHEN LANDLINE`,
    trust: session.trust,
    tokenBudget: buildTokenBudget(payload),
    chapters: CHAPTERS.map((chapter) => ({
      number: pad2(chapter),
      title: CHAPTER_TITLES[chapter].toUpperCase(),
      interruptSensitivity: CHAPTER_CONFIG[chapter].interruptSensitivity,
    })),
    transcript: buildTranscript(payload),
    memoryNodes: buildMemoryNodes(payload),
    gates: buildGates(payload),
    latency: buildLatency(payload, runtime),
    projectedBranches: buildProjectedBranches(payload),
    relayStatus: buildRelayStatus(payload, runtime),
    footer: {
      left: FOOTER_LEFT,
      right: FOOTER_RIGHT,
    },
  };
}

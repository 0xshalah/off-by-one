export type MemoryNodeKind = "person" | "place" | "promise" | "contradiction" | "object";
export type GateStatus = "PASSED" | "ACTIVE" | "LOCKED" | "FAILED";
export type InterruptSensitivity = "low" | "medium" | "high";

export interface ChapterStep {
  number: string;
  title: string;
  interruptSensitivity: InterruptSensitivity;
}

export interface TranscriptTurn {
  id: string;
  timestamp: string;
  role: "mira" | "caller" | "system_event";
  eventType?: "BARGE_IN" | "SILENCE_PROMPT" | "RECONNECT";
  text: string;
  ttftMs?: number;
  ttsFirstByteMs?: number;
}

export interface MemoryNode {
  id: string;
  kind: MemoryNodeKind;
  label: string;
  summary: string;
  verbatim: string;
  confidence: number;
  chapter: string;
  flagged: boolean;
}

export interface TransitionGate {
  id: string;
  rule: string;
  status: GateStatus;
  value: string;
}

export interface LatencyTelemetry {
  p50TurnMs: number | null;
  p95TurnMs: number | null;
  sampleCount: number;
  llmTtftMs: number | null;
  ttsFirstByteMs: number | null;
  relayJitterMs: number | null;
  streamCodec: string;
  histogram: number[];
}

export interface ProjectedBranch {
  id: string;
  code: string;
  rule: string;
  status: "PROJECTED" | "STANDBY";
}

export interface RelayStatusItem {
  label: string;
  active: boolean;
}

export interface JudgeDashboardState {
  sessionKey: string;
  activeChapter: number;
  callTimer: string;
  callActive: boolean;
  callStatus: "active" | "ended" | "none";
  lineLabel: string;
  trust: number;
  tokenBudget: { used: number; limit: number };
  chapters: ChapterStep[];
  transcript: TranscriptTurn[];
  memoryNodes: MemoryNode[];
  gates: TransitionGate[];
  latency: LatencyTelemetry;
  projectedBranches: ProjectedBranch[];
  relayStatus: RelayStatusItem[];
  footer: { left: string; right: string };
}

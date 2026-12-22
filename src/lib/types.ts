/**
 * Shared domain contracts for Off by One.
 *
 * Every module (web UI, API routes, relay server, tests) imports these types.
 * Keep this file dependency-free so it can be used from Node, the browser and
 * the standalone relay process.
 */

export const CHAPTERS = [1, 2, 3, 4, 5] as const;
export type ChapterNumber = (typeof CHAPTERS)[number];

export const CHAPTER_TITLES: Record<ChapterNumber, string> = {
  1: "Suspicion",
  2: "Curiosity",
  3: "The Favor",
  4: "Trouble",
  5: "Resolution",
};

export type MemoryKind = "person" | "place" | "promise" | "contradiction" | "object";

export type TurnRole = "caller" | "mira";

export type EndingBranch = "high_trust" | "middle" | "low_trust";

export type GateId =
  | "caller_name"
  | "fact_count"
  | "opinion_captured"
  | "calmed_or_escalated"
  | "ending_delivered";

export type GateStatusValue = "waiting" | "pending" | "passed" | "failed";

export type InterruptSensitivity = "low" | "medium" | "high";

export type LlmProviderName = "tokenrouter" | "gemini" | "openai" | "mock";

export type TtsProviderName = "ElevenLabs" | "Google" | string;

export interface ActiveConfig {
  interruptSensitivity: InterruptSensitivity;
  ttsProvider: TtsProviderName;
  voiceTier: string;
  llmProvider: LlmProviderName;
  maxSentences: number;
}

export interface SessionFlags {
  /** Count of non-person memory nodes with confidence >= 0.5. */
  factCount: number;
  opinionCaptured: boolean;
  calmed: boolean;
  escalated: boolean;
  endingDelivered: boolean;
}

export interface SessionRecord {
  sessionKey: string;
  chapter: ChapterNumber;
  trust: number;
  callerName: string | null;
  endingBranch: EndingBranch | null;
  activeConfig: ActiveConfig;
  flags: SessionFlags;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryNode {
  id: number;
  sessionKey: string;
  kind: MemoryKind;
  summary: string;
  verbatim: string;
  chapter: ChapterNumber;
  confidence: number;
  createdAt: string;
}

export interface MemoryNodeInput {
  sessionKey: string;
  kind: MemoryKind;
  summary: string;
  verbatim: string;
  chapter: ChapterNumber;
  confidence?: number;
}

export interface Turn {
  id: number;
  sessionKey: string;
  chapter: ChapterNumber;
  role: TurnRole;
  text: string;
  ttftMs: number | null;
  ttsFirstByteMs: number | null;
  totalTurnMs: number | null;
  createdAt: string;
}

export interface TurnInput {
  sessionKey: string;
  chapter: ChapterNumber;
  role: TurnRole;
  text: string;
  ttftMs?: number | null;
  ttsFirstByteMs?: number | null;
  totalTurnMs?: number | null;
}

export interface GateStatus {
  id: GateId;
  label: string;
  rule: string;
  status: GateStatusValue;
  detail: string;
}

export interface JudgeEvent {
  id: number;
  sessionKey: string;
  type: string;
  detail: string;
  createdAt: string;
}

export interface LatencySample {
  sessionKey: string;
  chapter: ChapterNumber;
  ttftMs: number;
  ttsFirstByteMs: number;
  totalTurnMs: number;
  provider: LlmProviderName;
  recordedAt: string;
}

export interface LatencyStats {
  p50: number;
  p95: number;
  count: number;
  window: number;
  lastUpdatedAt: string | null;
}

export interface EndingResult {
  branch: EndingBranch;
  title: string;
  condition: string;
  description: string;
}

/** Messages Twilio Conversation Relay sends to our WebSocket. */
export interface RelayConnectedMessage {
  type: "connected";
  protocol?: string;
  version?: string;
}

export interface RelaySetupMessage {
  type: "setup";
  sessionId?: string;
  callSid?: string;
  from?: string;
  to?: string;
  connectionType?: string;
  reconnectAttempt?: number;
  customParameters?: Record<string, string>;
}

export interface RelayPromptMessage {
  type: "prompt";
  voicePrompt: string;
  last?: boolean;
  lang?: string;
}

export interface RelayInterruptMessage {
  type: "interrupt";
  utteranceUntilInterrupt?: string;
}

export interface RelayDtmfMessage {
  type: "dtmf";
  digit: string;
}

export interface RelayErrorMessage {
  type: "error";
  description?: string;
}

export type RelayInbound =
  | RelayConnectedMessage
  | RelaySetupMessage
  | RelayPromptMessage
  | RelayInterruptMessage
  | RelayDtmfMessage
  | RelayErrorMessage;

/** Messages we send back to Twilio Conversation Relay. */
export interface RelayTextMessage {
  type: "text";
  token: string;
  last: boolean;
  preemptible?: boolean;
}

export interface RelayEndMessage {
  type: "end";
}

export type RelayOutbound = RelayTextMessage | RelayEndMessage;

export type JudgeSeedVariant = "default" | "high_trust" | "low_trust";

/** Live call lifecycle for the judge dashboard, one row per session. */
export interface CallStateRecord {
  sessionKey: string;
  active: boolean;
  startedAt: string | null;
  updatedAt: string;
  lastEvent: string | null;
}

/** Truthful runtime facts so the dashboard can label simulated vs live calls. */
export interface DashboardRuntimeInfo {
  llmMode: LlmProviderName;
  ttsProvider: string;
  twilioConfigured: boolean;
  relayConfigured: boolean;
  simulated: boolean;
}

export interface JudgeSessionPayload {
  session: SessionRecord;
  nodes: MemoryNode[];
  turns: Turn[];
  gates: GateStatus[];
  events: JudgeEvent[];
  latency: LatencyStats;
  judgeMode: boolean;
  runtime: DashboardRuntimeInfo;
  callState: CallStateRecord | null;
}

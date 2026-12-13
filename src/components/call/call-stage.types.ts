/**
 * Shared contract between useCallSession (controller) and CallStageView (UI).
 * The view is presentational: no fetching, no localStorage, no Twilio imports.
 */

export type CallStageMode =
  | "incoming"
  | "active"
  | "ended"
  | "simulation"
  | "unavailable";

export interface CallStageMemory {
  id: string;
  kind: string;
  label: string;
  summary: string;
  verbatim: string;
  chapter: string;
  confidence: number;
  flagged: boolean;
}

export type CallStageEventType =
  | "BARGE_IN"
  | "SILENCE_PROMPT"
  | "RECONNECT"
  | "CAP_WARNING";

export interface CallStageTurn {
  id: string;
  role: "mira" | "caller" | "system";
  time: string;
  text: string;
  eventType?: CallStageEventType;
}

/**
 * Unitless 0..1 audio levels from the Twilio "volume" event.
 *
 * These are written to a ref rather than React state so the meter can read
 * them inside its own animation frame without re-rendering the call stage.
 */
export interface CallStageVolumes {
  mira: number;
  caller: number;
}

/** Mutable ref written by the voice listener and read by the meter loop. */
export interface CallStageVolumesRef {
  current: CallStageVolumes | null;
}

/**
 * Active HTTP 429 cooldown. `detailText` names the endpoint that throttled so
 * the banner and status line stay honest about where the limit applied.
 */
export interface CallStageRateLimit {
  remainingSeconds: number;
  totalWindowSeconds: number;
  detailText: string;
}

export interface CallStageViewProps {
  /** Transport state drives the primary surface. */
  mode: CallStageMode;
  transport: "boot" | "voice" | "simulation" | "unavailable";
  sessionKey: string | null;
  chapter: number;
  chapterTitle: string;
  trust: number;
  callTimer: string;
  incomingInvite: boolean;
  latencyMs: number | null;
  codec: string;
  memories: CallStageMemory[];
  turns: CallStageTurn[];

  /** Live meter levels. Stable ref, mutated at audio-event rate. */
  volumeRef: CallStageVolumesRef;

  /** True only while a voice call is connected and volume events are valid. */
  volumesLive: boolean;

  muted: boolean;
  callActive: boolean;
  endingDelivered: boolean;
  statusMessage: string | null;
  error: string | null;

  /** Non-null while a 429 cooldown blocks new token or simulation requests. */
  rateLimit: CallStageRateLimit | null;

  /** Simulation is the no-credential fallback and stays available. */
  simulationAvailable: boolean;
  simulationText: string;
  simulationSending: boolean;

  onAnswer: () => void;
  onEnd: () => void;
  onToggleMute: () => void;
  onSimulationTextChange: (value: string) => void;
  onSimulationSubmit: () => void;
  onUseSimulation: () => void;
  onOpenEnding: () => void;
  onOpenPstn: () => void;
  onRefresh: () => void;
}

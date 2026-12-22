"use client";

/**
 * Controller for the call page.
 *
 * Owns the Twilio Voice device, the simulation transport, and the live
 * session poll. The view stays presentational: this hook exposes exactly
 * CallStageViewProps plus `transport` and `refresh`.
 *
 * Honesty rules enforced here:
 * - `mode` only becomes "active" after a call is accepted or connected.
 * - `mode` only becomes "ended" after the call disconnects (or an incoming
 *   call is rejected), never at the moment the user presses a button.
 * - Volume levels come from the Twilio "volume" event and are written to a
 *   ref so the meter can read them without re-rendering. `volumesLive` is a
 *   coarse start/stop flag; simulation never fabricates audio levels.
 * - Errors and status lines describe what actually happened, including a
 *   missing Twilio configuration, a failed register, or a failed turn.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Call, Device } from "@twilio/voice-sdk";
import {
  bootstrapSessionKey,
  ensureSessionKey,
  sessionIdentity,
} from "@/lib/session-key";
import { toMeterUnit } from "@/lib/signal-level";
import {
  CHAPTER_TITLES,
  type CallStateRecord,
  type JudgeEvent,
  type MemoryNode,
  type SessionRecord,
  type Turn,
} from "@/lib/types";
import type {
  CallStageEventType,
  CallStageMemory,
  CallStageMode,
  CallStageRateLimit,
  CallStageTurn,
  CallStageViewProps,
  CallStageVolumes,
} from "./call-stage.types";

export type CallTransport = "boot" | "voice" | "simulation" | "unavailable";

export interface UseCallSessionResult extends CallStageViewProps {
  transport: CallTransport;
  refresh: () => Promise<void>;
}

interface LivePayload {
  session: SessionRecord;
  nodes: MemoryNode[];
  turns: Turn[];
  events: JudgeEvent[];
  callState: CallStateRecord | null;
}

type ErrorSource = "live" | "simulation" | "voice" | "boot";

type VoiceTokenResult =
  | { kind: "token"; token: string }
  | { kind: "not_configured" }
  | { kind: "rate_limited"; retryAfterSeconds: number | null }
  | { kind: "rejected"; httpStatus: number; message: string };

const POLL_INTERVAL_MS = 2_000;
const DEFAULT_CHAPTER = 1;
const DEFAULT_TRUST = 10;
const DEFAULT_CODEC = "PCMU";
const DEFAULT_RATE_LIMIT_SECONDS = 60;

/** Calls are wired once even if Device and Call both report the same object. */
const wiredCalls = new WeakSet<Call>();

const EVENT_TYPES: Record<string, CallStageEventType> = {
  barge_in: "BARGE_IN",
  call_cap_warning: "CAP_WARNING",
  call_capped: "CAP_WARNING",
  call_silence_hangup: "SILENCE_PROMPT",
  relay_error: "RECONNECT",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function errorFrom(value: unknown): string | null {
  if (!isRecord(value)) return null;
  const error = value.error;
  return typeof error === "string" && error.trim().length > 0 ? error : null;
}

/**
 * Reads the cooldown from a 429. Prefers the Retry-After header (seconds or
 * HTTP-date), then a JSON `retryAfterSeconds` field. Returns null when the
 * response carried no usable value so callers can apply the 60s default.
 */
function parseRetryAfter(response: Response, body: unknown): number | null {
  const header = response.headers.get("Retry-After");
  if (header) {
    const seconds = Number(header.trim());
    if (Number.isFinite(seconds) && seconds > 0) return Math.ceil(seconds);

    const dateMs = Date.parse(header);
    if (Number.isFinite(dateMs)) {
      const untilDate = Math.ceil((dateMs - Date.now()) / 1_000);
      if (untilDate > 0) return untilDate;
    }
  }

  if (isRecord(body)) {
    const bodySeconds = body.retryAfterSeconds;
    if (
      typeof bodySeconds === "number" &&
      Number.isFinite(bodySeconds) &&
      bodySeconds > 0
    ) {
      return Math.ceil(bodySeconds);
    }
  }

  return null;
}

function parseLivePayload(value: unknown): LivePayload | null {
  if (!isRecord(value) || !isRecord(value.session)) return null;

  const session = value.session;
  if (typeof session.sessionKey !== "string") return null;
  if (typeof session.chapter !== "number") return null;
  if (typeof session.trust !== "number") return null;
  if (!isRecord(session.flags)) return null;
  if (typeof session.flags.endingDelivered !== "boolean") return null;
  if (typeof session.flags.factCount !== "number") return null;
  if (
    session.endingBranch !== null &&
    typeof session.endingBranch !== "string"
  ) {
    return null;
  }
  if (!Array.isArray(value.nodes)) return null;
  if (!Array.isArray(value.turns)) return null;
  if (!Array.isArray(value.events)) return null;
  if (value.callState !== null && !isRecord(value.callState)) return null;

  return value as unknown as LivePayload;
}

async function requestVoiceToken(sessionKey: string): Promise<VoiceTokenResult> {
  let response: Response;
  try {
    response = await fetch(
      `/api/twilio/token?identity=${encodeURIComponent(sessionIdentity(sessionKey))}`,
      { cache: "no-store", credentials: "same-origin" },
    );
  } catch (cause) {
    return {
      kind: "rejected",
      httpStatus: 0,
      message:
        cause instanceof Error && cause.message.length > 0
          ? cause.message
          : "The voice token request failed.",
    };
  }

  if (response.status === 501) return { kind: "not_configured" };

  if (response.status === 429) {
    const body: unknown = await response.json().catch(() => null);
    return {
      kind: "rate_limited",
      retryAfterSeconds: parseRetryAfter(response, body),
    };
  }

  if (!response.ok) {
    return {
      kind: "rejected",
      httpStatus: response.status,
      message: `Voice token unavailable (${response.status}).`,
    };
  }

  const body: unknown = await response.json().catch(() => null);
  const token =
    isRecord(body) && typeof body.token === "string" && body.token.length > 0
      ? body.token
      : null;

  if (!token) {
    return {
      kind: "rejected",
      httpStatus: response.status,
      message: "Token response did not include a token.",
    };
  }

  return { kind: "token", token };
}

function mapMemories(nodes: MemoryNode[]): CallStageMemory[] {
  return nodes.map((node) => ({
    id: String(node.id),
    kind: node.kind,
    label: `${node.kind}: ${node.summary.slice(0, 60)}`,
    summary: node.summary,
    verbatim: node.verbatim,
    chapter: String(node.chapter).padStart(2, "0"),
    confidence: node.confidence,
    flagged: node.kind === "contradiction" || node.confidence < 0.6,
  }));
}

function clockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "--:--:--";
  return [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

function timestamp(iso: string): number {
  const value = Date.parse(iso);
  return Number.isNaN(value) ? 0 : value;
}

interface PositionedTurn {
  at: number;
  order: number;
  turn: CallStageTurn;
}

function mapTurns(payload: LivePayload | null): CallStageTurn[] {
  if (!payload) return [];

  const seen = new Set<string>();
  const combined: PositionedTurn[] = [];
  let order = 0;

  for (const turn of payload.turns) {
    const id = `turn:${turn.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    combined.push({
      at: timestamp(turn.createdAt),
      order: order++,
      turn: {
        id,
        role: turn.role === "caller" ? "caller" : "mira",
        time: clockTime(turn.createdAt),
        text: turn.text,
      },
    });
  }

  for (const event of payload.events) {
    const eventType = EVENT_TYPES[event.type];
    if (!eventType) continue;
    const id = `event:${event.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const detail =
      typeof event.detail === "string" ? event.detail.trim() : "";
    combined.push({
      at: timestamp(event.createdAt),
      order: order++,
      turn: {
        id,
        role: "system",
        time: clockTime(event.createdAt),
        text: detail.length > 0 ? detail : event.type,
        eventType,
      },
    });
  }

  combined.sort((a, b) => a.at - b.at || a.order - b.order);
  return combined.slice(-30).map((entry) => entry.turn);
}

function lastMiraLatency(turns: Turn[]): number | null {
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const turn = turns[index];
    if (turn.role === "mira" && typeof turn.totalTurnMs === "number") {
      return turn.totalTurnMs;
    }
  }
  return null;
}

function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1_000));
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function focusSimulationInput(): void {
  if (typeof window === "undefined") return;
  window.setTimeout(() => {
    const input = document.querySelector<HTMLInputElement>(
      "[data-simulation-input], #call-simulation-input, #simulate-input",
    );
    input?.focus();
  }, 0);
}

export function useCallSession(options?: {
  initialSessionKey?: string | null;
}): UseCallSessionResult {
  const initialKeyOption = options?.initialSessionKey ?? null;

  const [sessionKey, setSessionKey] = useState<string | null>(null);
  const [transport, setTransport] = useState<CallTransport>("boot");
  const [mode, setMode] = useState<CallStageMode>("incoming");
  const [live, setLive] = useState<LivePayload | null>(null);
  const [callTimer, setCallTimer] = useState("00:00");
  const [codec, setCodec] = useState(DEFAULT_CODEC);
  const [volumesLive, setVolumesLive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [callActive, setCallActive] = useState(false);
  const [incomingInvite, setIncomingInvite] = useState(false);
  const [statusMessage, setStatusMessage] = useState("Opening the line.");
  const [error, setError] = useState<string | null>(null);
  const [simulationAvailable, setSimulationAvailable] = useState(false);
  const [simulationText, setSimulationText] = useState("");
  const [simulationSending, setSimulationSending] = useState(false);
  const [rateLimit, setRateLimit] = useState<CallStageRateLimit | null>(null);

  const mountedRef = useRef(false);
  const bootIdRef = useRef(0);
  const requestSeqRef = useRef(0);
  const sessionKeyRef = useRef<string | null>(null);
  const transportRef = useRef<CallTransport>("boot");
  const deviceRef = useRef<Device | null>(null);
  const incomingCallRef = useRef<Call | null>(null);
  const activeCallRef = useRef<Call | null>(null);
  const callStartedAtRef = useRef<number | null>(null);
  const connectingRef = useRef(false);
  const connectSeqRef = useRef(0);
  const hangupRequestedRef = useRef(false);
  const mutedRef = useRef(false);
  const volumesRef = useRef<CallStageVolumes | null>(null);
  const simulationTextRef = useRef("");
  const sendingRef = useRef(false);
  const rateLimitRef = useRef<CallStageRateLimit | null>(null);
  const errorSourceRef = useRef<ErrorSource | null>(null);

  const applyTransport = useCallback((next: CallTransport): void => {
    transportRef.current = next;
    setTransport(next);
  }, []);

  const setRateLimitState = useCallback(
    (next: CallStageRateLimit | null): void => {
      rateLimitRef.current = next;
      setRateLimit(next);
    },
    [],
  );

  /** Records a 429 and blocks new token/simulation requests until it clears. */
  const applyRateLimit = useCallback(
    (endpoint: string, retryAfterSeconds: number | null): void => {
      const remainingSeconds = Math.max(
        1,
        Math.ceil(retryAfterSeconds ?? DEFAULT_RATE_LIMIT_SECONDS),
      );
      const totalWindowSeconds = Math.max(
        remainingSeconds,
        DEFAULT_RATE_LIMIT_SECONDS,
      );

      setRateLimitState({
        remainingSeconds,
        totalWindowSeconds,
        detailText: `Rate limit exceeded on ${endpoint}`,
      });
      setStatusMessage(`Rate limited. Retry in ${remainingSeconds}s.`);
    },
    [setRateLimitState],
  );

  // One-second cooldown tick. Keyed on presence so the interval is not
  // recreated on every decrement, and clears itself at zero.
  const rateLimitActive = rateLimit !== null;
  useEffect(() => {
    if (!rateLimitActive) return;

    const timer = window.setInterval(() => {
      const current = rateLimitRef.current;
      if (!current) return;
      const nextSeconds = current.remainingSeconds - 1;
      if (nextSeconds <= 0) {
        setRateLimitState(null);
        setStatusMessage((previous) =>
          previous.startsWith("Rate limited.")
            ? "Rate limit cleared. The line is ready."
            : previous,
        );
        return;
      }
      setRateLimitState({ ...current, remainingSeconds: nextSeconds });
      setStatusMessage((previous) =>
        previous.startsWith("Rate limited.")
          ? `Rate limited. Retry in ${nextSeconds}s.`
          : previous,
      );
    }, 1_000);

    return () => {
      window.clearInterval(timer);
    };
  }, [rateLimitActive, setRateLimitState]);

  const refresh = useCallback(async (): Promise<void> => {
    const key = sessionKeyRef.current;
    if (!key) return;

    const sequence = requestSeqRef.current + 1;
    requestSeqRef.current = sequence;

    try {
      const response = await fetch(
        `/api/session/live?key=${encodeURIComponent(key)}`,
        { cache: "no-store", credentials: "same-origin" },
      );
      const body: unknown = await response.json().catch(() => null);

      if (sequence !== requestSeqRef.current || !mountedRef.current) return;

      // A 404 is normal before the first turn or relay setup creates the row.
      if (response.status === 404) {
        setLive(null);
        if (errorSourceRef.current === "live") {
          errorSourceRef.current = null;
          setError(null);
        }
        return;
      }

      if (!response.ok) {
        throw new Error(
          errorFrom(body) ?? `Live session load failed (${response.status}).`,
        );
      }

      const payload = parseLivePayload(body);
      if (!payload) throw new Error("Live session payload was malformed.");

      setLive(payload);
      if (errorSourceRef.current === "live") {
        errorSourceRef.current = null;
        setError(null);
      }
    } catch (cause) {
      if (sequence !== requestSeqRef.current || !mountedRef.current) return;
      errorSourceRef.current = "live";
      setError(
        cause instanceof Error && cause.message.length > 0
          ? cause.message
          : "Could not reach the live session API.",
      );
    }
  }, []);

  const handleCallEnded = useCallback(
    (message: string): void => {
      activeCallRef.current = null;
      incomingCallRef.current = null;
      callStartedAtRef.current = null;
      connectSeqRef.current += 1;
      connectingRef.current = false;
      hangupRequestedRef.current = false;
      if (!mountedRef.current) return;

      setCallActive(false);
      setIncomingInvite(false);
      volumesRef.current = null;
      setVolumesLive(false);
      mutedRef.current = false;
      setMuted(false);
      setMode("ended");
      setStatusMessage(message);
      void refresh();
    },
    [refresh],
  );

  const activateCall = useCallback(
    (call: Call): void => {
      activeCallRef.current = call;
      incomingCallRef.current = null;
      callStartedAtRef.current = Date.now();
      if (!mountedRef.current) return;

      const isMuted = call.isMuted();
      mutedRef.current = isMuted;
      setMuted(isMuted);
      setCallActive(true);
      setIncomingInvite(false);
      volumesRef.current = null;
      setVolumesLive(true);
      setMode("active");
      const callCodec =
        typeof call.codec === "string" ? call.codec.trim() : "";
      if (callCodec.length > 0) {
        setCodec(callCodec);
      }
      setStatusMessage("Line open. Mira is on the call.");
      errorSourceRef.current = null;
      setError(null);
      void refresh();
    },
    [refresh],
  );

  const attachCall = useCallback(
    (call: Call): void => {
      if (wiredCalls.has(call)) return;
      wiredCalls.add(call);

      call.on("accept", () => {
        if (mountedRef.current) activateCall(call);
      });
      call.on("disconnect", () => {
        if (mountedRef.current) {
          handleCallEnded("The call ended. The line is idle.");
        }
      });
      call.on("cancel", () => {
        if (mountedRef.current) {
          handleCallEnded("The call was cancelled.");
        }
      });
      call.on("reject", () => {
        if (mountedRef.current) {
          handleCallEnded("The incoming call was declined.");
        }
      });
      call.on("error", (callError: Error) => {
        if (!mountedRef.current) return;
        errorSourceRef.current = "voice";
        setError(callError.message || "Call error.");
      });
      call.on("mute", (isMuted: boolean) => {
        if (!mountedRef.current || activeCallRef.current !== call) return;
        mutedRef.current = isMuted;
        setMuted(isMuted);
        setStatusMessage(isMuted ? "Microphone muted." : "Microphone live.");
      });
      call.on("volume", (input: number, output: number) => {
        if (!mountedRef.current || activeCallRef.current !== call) return;
        // Ref write only: no React render on the audio event path.
        volumesRef.current = {
          mira: toMeterUnit(output),
          caller: toMeterUnit(input),
        };
      });
      call.on("reconnecting", () => {
        if (mountedRef.current) setStatusMessage("The line is reconnecting.");
      });
      call.on("reconnected", () => {
        if (mountedRef.current) setStatusMessage("The line reconnected.");
      });
    },
    [activateCall, handleCallEnded],
  );

  // Boot once per component lifetime. The effect-scoped `cancelled` flag and
  // `bootIdRef` keep the StrictMode double-invoke from racing two devices.
  useEffect(() => {
    mountedRef.current = true;
    bootIdRef.current += 1;
    const bootId = bootIdRef.current;

    const key = ensureSessionKey(initialKeyOption);
    sessionKeyRef.current = key;
    setSessionKey(key);
    setSimulationAvailable(true);

    let cancelled = false;
    const isCancelled = (): boolean =>
      cancelled || bootIdRef.current !== bootId || !mountedRef.current;

    const boot = async (): Promise<void> => {
      let device: Device | null = null;

      try {
        // Bootstrap signs the key into a server HttpOnly cookie. A null result
        // is non-fatal: the local key keeps the line working.
        const bootKey = await bootstrapSessionKey(key);
        if (isCancelled()) return;
        const activeKey = bootKey ?? key;
        if (bootKey && bootKey !== key) {
          sessionKeyRef.current = bootKey;
          setSessionKey(bootKey);
        }

        const tokenResult = await requestVoiceToken(activeKey);
        if (isCancelled()) return;

        if (tokenResult.kind === "rate_limited") {
          applyRateLimit("/api/twilio/token", tokenResult.retryAfterSeconds);
          applyTransport("simulation");
          setMode((current) => (current === "ended" ? current : "simulation"));
          return;
        }

        if (tokenResult.kind === "not_configured") {
          applyTransport("simulation");
          setMode((current) => (current === "ended" ? current : "simulation"));
          setStatusMessage("Twilio is not configured. Simulation line active.");
          return;
        }

        if (tokenResult.kind === "rejected") {
          applyTransport("simulation");
          setMode((current) => (current === "ended" ? current : "simulation"));
          setStatusMessage(
            tokenResult.httpStatus === 0
              ? "The voice leg is unreachable. Simulation line active."
              : `Voice token unavailable (${tokenResult.httpStatus}). Simulation line active.`,
          );
          if (tokenResult.httpStatus === 0) {
            errorSourceRef.current = "boot";
            setError(tokenResult.message);
          }
          return;
        }

        const voiceModule = await import("@twilio/voice-sdk");
        if (isCancelled()) return;

        device = new voiceModule.Device(tokenResult.token, { logLevel: 1 });
        deviceRef.current = device;

        device.on("registered", () => {
          if (isCancelled()) return;
          applyTransport("voice");
          setMode((current) =>
            current === "active" || current === "ended" ? current : "incoming",
          );
          setStatusMessage("Voice leg registered. Call Mira or use text simulation.");
        });
        device.on("incoming", (call: Call) => {
          if (isCancelled()) return;
          incomingCallRef.current = call;
          attachCall(call);
          setIncomingInvite(true);
          setMode("incoming");
          setStatusMessage("Incoming call from Mira. Pick up to answer.");
        });
        device.on("connect", (call: Call) => {
          if (isCancelled()) return;
          if (hangupRequestedRef.current) {
            hangupRequestedRef.current = false;
            try {
              call.disconnect();
            } catch {
              // The call was already gone.
            }
            return;
          }
          attachCall(call);
          activateCall(call);
        });
        device.on("disconnect", () => {
          if (isCancelled()) return;
          handleCallEnded("The call ended. The line is idle.");
        });
        device.on("error", (deviceError: Error) => {
          if (isCancelled()) return;
          errorSourceRef.current = "voice";
          setError(deviceError.message || "Voice SDK error.");
        });
        device.on("unregistered", () => {
          if (isCancelled()) return;
          setStatusMessage("The voice leg unregistered. The line is idle.");
        });
        device.on("tokenWillExpire", () => {
          void (async () => {
            if (isCancelled()) return;
            const renewed = await requestVoiceToken(activeKey);
            if (isCancelled() || deviceRef.current !== device) return;
            if (renewed.kind === "token") {
              device?.updateToken(renewed.token);
            } else if (renewed.kind === "rate_limited") {
              applyRateLimit("/api/twilio/token", renewed.retryAfterSeconds);
            } else {
              setStatusMessage(
                "Voice token refresh failed. The line may drop.",
              );
            }
          })();
        });

        await device.register();
        if (isCancelled()) return;

        applyTransport("voice");
        setMode((current) =>
          current === "active" || current === "ended" ? current : "incoming",
        );
        setStatusMessage("Voice leg registered. Call Mira or use text simulation.");
      } catch (cause) {
        if (device) {
          try {
            device.destroy();
          } catch {
            // Already destroyed by a newer boot cycle.
          }
        }
        if (deviceRef.current === device) deviceRef.current = null;
        if (isCancelled()) return;

        applyTransport("simulation");
        setMode((current) => (current === "ended" ? current : "simulation"));
        setStatusMessage("The voice leg could not start. Simulation line active.");
        errorSourceRef.current = "voice";
        setError(
          cause instanceof Error && cause.message.length > 0
            ? cause.message
            : "The voice SDK failed to start.",
        );
      }
    };

    void boot();

    return () => {
      cancelled = true;
      mountedRef.current = false;
      requestSeqRef.current += 1;

      activeCallRef.current = null;
      incomingCallRef.current = null;
      callStartedAtRef.current = null;

      const device = deviceRef.current;
      deviceRef.current = null;
      if (device) {
        try {
          device.destroy();
        } catch {
          // Device already gone.
        }
      }
    };
    // Callbacks below are stable useCallback values.
  }, [
    initialKeyOption,
    applyTransport,
    applyRateLimit,
    attachCall,
    activateCall,
    handleCallEnded,
  ]);

  useEffect(() => {
    if (!sessionKey) return;
    void refresh();
  }, [sessionKey, refresh]);

  useEffect(() => {
    if (!sessionKey) return;

    const shouldPoll =
      callActive || (transport === "voice" && mode !== "ended");
    if (!shouldPoll) return;

    void refresh();
    const timer = window.setInterval(() => {
      void refresh();
    }, POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [sessionKey, transport, callActive, mode, refresh]);

  const callState = live?.callState ?? null;
  const callStateActive = callState?.active === true;
  const callStateStartedAt = callState?.startedAt ?? null;
  const callStateUpdatedAt = callState?.updatedAt ?? null;

  useEffect(() => {
    const tick = (): void => {
      const now = Date.now();
      const updatedMs = callStateUpdatedAt
        ? Date.parse(callStateUpdatedAt)
        : Number.NaN;
      const fresh =
        callStateActive &&
        Number.isFinite(updatedMs) &&
        now - updatedMs < 60_000;

      if (fresh || callActive) {
        const serverStart =
          fresh && callStateStartedAt
            ? Date.parse(callStateStartedAt)
            : Number.NaN;
        const start = Number.isFinite(serverStart)
          ? serverStart
          : callActive
            ? callStartedAtRef.current
            : null;

        if (start !== null) {
          setCallTimer(formatDuration(now - start));
          return;
        }
      }

      if (callStateStartedAt && callStateUpdatedAt) {
        const start = Date.parse(callStateStartedAt);
        const end = Date.parse(callStateUpdatedAt);
        if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
          setCallTimer(formatDuration(end - start));
          return;
        }
      }

      setCallTimer("00:00");
    };

    tick();
    if (!callStateActive && !callActive) return;

    const timer = window.setInterval(tick, 1_000);
    return () => {
      window.clearInterval(timer);
    };
  }, [callStateActive, callStateStartedAt, callStateUpdatedAt, callActive]);

  const endingReached =
    live !== null &&
    !incomingInvite &&
    live.session.chapter === 5 &&
    live.session.flags.endingDelivered === true &&
    live.session.endingBranch !== null;

  useEffect(() => {
    if (!live || callActive || !endingReached) return;

    setMode((current) => (current === "unavailable" ? current : "ended"));
    setStatusMessage((current) =>
      current === "The call ended. The line is idle."
        ? current
        : "The ending has been delivered. Open the ending dossier.",
    );
  }, [live, callActive, endingReached]);

  const onAnswer = useCallback((): void => {
    const activeLimit = rateLimitRef.current;
    if (activeLimit) {
      setStatusMessage(
        `Rate limited. Retry in ${activeLimit.remainingSeconds}s.`,
      );
      return;
    }

    const incoming = incomingCallRef.current;
    if (incoming) {
      setStatusMessage("Answering the incoming call.");
      errorSourceRef.current = null;
      setError(null);
      try {
        incoming.accept();
      } catch (cause) {
        errorSourceRef.current = "voice";
        setError(
          cause instanceof Error && cause.message.length > 0
            ? cause.message
            : "The incoming call could not be answered.",
        );
      }
      return;
    }

    const device = deviceRef.current;
    const key = sessionKeyRef.current;

    if (device && key) {
      if (connectingRef.current) return;
      connectingRef.current = true;
      hangupRequestedRef.current = false;
      const sequence = connectSeqRef.current + 1;
      connectSeqRef.current = sequence;

      setStatusMessage("Connecting the voice leg.");
      errorSourceRef.current = null;
      setError(null);
      void device
        .connect({ params: { session: key } })
        .then((call) => {
          if (sequence !== connectSeqRef.current) {
            // The user ended the attempt before it connected.
            if (mountedRef.current) {
              try {
                call.disconnect();
              } catch {
                // The call was already gone.
              }
            }
            return;
          }
          if (!mountedRef.current) return;
          attachCall(call);
          // device.connect() resolves only after the SDK accepts the call.
          activateCall(call);
        })
        .catch((cause: unknown) => {
          if (sequence !== connectSeqRef.current || !mountedRef.current) return;
          // A failed connect stays in the incoming surface. Never claim active.
          setMode("incoming");
          setStatusMessage(
            "The voice call could not be started. The simulation line is available.",
          );
          errorSourceRef.current = "voice";
          setError(
            cause instanceof Error && cause.message.length > 0
              ? cause.message
              : "The voice call could not be started.",
          );
        })
        .finally(() => {
          if (sequence === connectSeqRef.current) {
            connectingRef.current = false;
          }
        });
      return;
    }

    if (transportRef.current === "boot") {
      setStatusMessage("The line is still opening. Try again in a moment.");
      return;
    }

    applyTransport(
      transportRef.current === "voice" ? "voice" : "simulation",
    );
    setMode("simulation");
    setStatusMessage("Simulation line active. Type to Mira below.");
    focusSimulationInput();
  }, [activateCall, applyTransport, attachCall]);

  const onEnd = useCallback((): void => {
    // Invalidate any connect attempt that has not resolved yet.
    hangupRequestedRef.current = connectingRef.current;
    connectSeqRef.current += 1;
    connectingRef.current = false;

    const incoming = incomingCallRef.current;
    if (incoming) {
      setIncomingInvite(false);
      setStatusMessage("Declining the incoming call.");
      try {
        incoming.reject();
      } catch (cause) {
        errorSourceRef.current = "voice";
        setError(
          cause instanceof Error && cause.message.length > 0
            ? cause.message
            : "The incoming call could not be declined.",
        );
      }
      return;
    }

    const call = activeCallRef.current;
    if (call) {
      setIncomingInvite(false);
      setStatusMessage("Hanging up.");
      try {
        call.disconnect();
      } catch (cause) {
        errorSourceRef.current = "voice";
        setError(
          cause instanceof Error && cause.message.length > 0
            ? cause.message
            : "The call could not be hung up.",
        );
      }
      return;
    }

    if (transportRef.current === "boot") {
      setStatusMessage("The line is still opening. Nothing to end yet.");
      return;
    }

    if (transportRef.current === "simulation") {
      setMode("ended");
      setStatusMessage("The simulation line is closed.");
      return;
    }

    if (transportRef.current === "voice") {
      setMode("ended");
      setStatusMessage("The line is idle.");
      return;
    }

    setMode("unavailable");
    setStatusMessage("No call transport is available.");
  }, []);

  const onToggleMute = useCallback((): void => {
    const call = activeCallRef.current;
    if (!call) {
      setStatusMessage("Muting is only available on a live voice call.");
      return;
    }

    const next = !mutedRef.current;
    try {
      call.mute(next);
      const actual = call.isMuted();
      mutedRef.current = actual;
      setMuted(actual);
    } catch (cause) {
      errorSourceRef.current = "voice";
      setError(
        cause instanceof Error && cause.message.length > 0
          ? cause.message
          : "The microphone could not be changed.",
      );
    }
  }, []);

  const onSimulationTextChange = useCallback((value: string): void => {    simulationTextRef.current = value;
    setSimulationText(value);
  }, []);

  const onSimulationSubmit = useCallback((): void => {
    const key = sessionKeyRef.current;
    const text = simulationTextRef.current.trim();
    if (!key || text.length === 0 || sendingRef.current) return;

    const activeLimit = rateLimitRef.current;
    if (activeLimit) {
      setStatusMessage(
        `Rate limited. Retry in ${activeLimit.remainingSeconds}s.`,
      );
      return;
    }

    sendingRef.current = true;
    setSimulationSending(true);
    errorSourceRef.current = null;
    setError(null);

    void (async () => {
      try {
        const response = await fetch("/api/simulate/turn", {
          method: "POST",
          cache: "no-store",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ sessionKey: key, text }),
        });
        const body: unknown = await response.json().catch(() => null);

        if (response.status === 429) {
          // Keep the typed line so the caller can resend after the cooldown.
          applyRateLimit(
            "/api/simulate/turn",
            parseRetryAfter(response, body),
          );
          return;
        }

        if (!response.ok) {
          throw new Error(
            errorFrom(body) ?? `Turn failed (${response.status}).`,
          );
        }
        if (!isRecord(body) || typeof body.reply !== "string") {
          throw new Error("The line returned an empty response.");
        }

        if (!mountedRef.current) return;
        simulationTextRef.current = "";
        setSimulationText("");
        if (transportRef.current === "simulation") {
          setStatusMessage("Turn delivered. Mira replied.");
        }
        await refresh();
      } catch (cause) {
        if (!mountedRef.current) return;
        errorSourceRef.current = "simulation";
        setError(
          cause instanceof Error && cause.message.length > 0
            ? cause.message
            : "The turn could not be completed.",
        );
      } finally {
        sendingRef.current = false;
        if (mountedRef.current) setSimulationSending(false);
      }
    })();
  }, [applyRateLimit, refresh]);

  const onUseSimulation = useCallback((): void => {
    applyTransport("simulation");
    setMode("simulation");
    setStatusMessage("Simulation line active. Type to Mira.");
    focusSimulationInput();
  }, [applyTransport]);

  const onOpenEnding = useCallback((): void => {
    if (typeof window === "undefined") return;
    const key = sessionKeyRef.current;
    window.location.assign(
      key ? `/ending?session=${encodeURIComponent(key)}` : "/ending",
    );
  }, []);

  const onOpenPstn = useCallback((): void => {
    if (typeof window === "undefined") return;
    // The modal launcher listens for this event and calls preventDefault when
    // it handles the request. Otherwise the PSTN copy page is the fallback.
    const event = new CustomEvent("obo:open-pstn", {
      cancelable: true,
      bubbles: true,
    });
    const consumed = !window.dispatchEvent(event);
    if (!consumed) {
      window.location.assign("/call?mode=pstn");
    }
  }, []);

  const onRefresh = useCallback((): void => {
    void refresh();
  }, [refresh]);

  const memories = useMemo(
    () => mapMemories(live?.nodes ?? []),
    [live],
  );
  const turns = useMemo(() => mapTurns(live), [live]);
  const latencyMs = useMemo(
    () => lastMiraLatency(live?.turns ?? []),
    [live],
  );

  return {
    mode,
    sessionKey,
    chapter: live?.session.chapter ?? DEFAULT_CHAPTER,
    chapterTitle:
      CHAPTER_TITLES[live?.session.chapter ?? DEFAULT_CHAPTER].toUpperCase(),
    trust: live?.session.trust ?? DEFAULT_TRUST,
    callTimer,
    latencyMs,
    codec,
    memories,
    turns,
    volumeRef: volumesRef,
    volumesLive,
    muted,
    callActive,
    incomingInvite,
    endingDelivered: live?.session.flags.endingDelivered === true,
    statusMessage,
    error,
    rateLimit,
    simulationAvailable,
    simulationText,
    simulationSending,
    onAnswer,
    onEnd,
    onToggleMute,
    onSimulationTextChange,
    onSimulationSubmit,
    onUseSimulation,
    onOpenEnding,
    onOpenPstn,
    onRefresh,
    transport,
    refresh,
  };
}

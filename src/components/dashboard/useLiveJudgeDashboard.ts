"use client";

/**
 * Live polling hook for the judge dashboard.
 *
 * The hook owns no database access. It polls the judge session API while the
 * tab is visible, maps the payload through the dashboard adapter, and exposes
 * the judge actions (reset, callback, export). In sample mode it renders the
 * static mock state and refuses actions that need a live session.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import sampleDashboardMock from "@/content/dashboard-mock-state.json";
import type { JudgeDashboardState } from "@/components/dashboard/dashboard.types";
import { buildJudgeDashboardState } from "@/lib/dashboard-adapter";
import type {
  CallStateRecord,
  DashboardRuntimeInfo,
  JudgeSessionPayload,
} from "@/lib/types";

export type DashboardMode = "live" | "sample";

export interface DashboardActionResult {
  ok: boolean;
  message: string;
}

export interface LiveJudgeDashboard {
  state: JudgeDashboardState;
  mode: DashboardMode;
  sessionKey: string | null;
  runtime: DashboardRuntimeInfo | null;
  callState: CallStateRecord | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  resetMemory: () => Promise<DashboardActionResult>;
  triggerCallback: (pin: string) => Promise<DashboardActionResult>;
  exportJson: () => Promise<DashboardActionResult>;
}

const SESSION_STORAGE_KEY = "obo.sessionKey";
const POLL_INTERVAL_MS = 2500;
const MAX_SESSION_KEY_LENGTH = 200;

const SAMPLE_STATE = sampleDashboardMock as unknown as JudgeDashboardState;

const NO_LIVE_SESSION = "No live session. Open /call first.";

function normalizeSessionKey(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_SESSION_KEY_LENGTH) {
    return null;
  }
  return trimmed;
}

function resolveSessionKey(initial: string | null): string | null {
  const fromOption = normalizeSessionKey(initial);
  if (fromOption) return fromOption;

  if (typeof window === "undefined") return null;

  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = normalizeSessionKey(
      params.get("session") || params.get("key"),
    );
    if (fromUrl) return fromUrl;

    return normalizeSessionKey(window.localStorage.getItem(SESSION_STORAGE_KEY));
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function errorFrom(value: unknown): string | null {
  if (!isRecord(value)) return null;
  const error = value.error;
  return typeof error === "string" && error.trim().length > 0 ? error : null;
}

async function readJson(response: Response): Promise<unknown> {
  return (await response.json().catch(() => null)) as unknown;
}

function sanitizeKey(key: string): string {
  const cleaned = key
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return cleaned || "session";
}

export function useLiveJudgeDashboard(
  options: { initialSessionKey?: string | null } = {},
): LiveJudgeDashboard {
  const initialKeyOption = options.initialSessionKey ?? null;

  const [state, setState] = useState<JudgeDashboardState>(SAMPLE_STATE);
  const [mode, setMode] = useState<DashboardMode>("sample");
  const [sessionKey, setSessionKey] = useState<string | null>(null);
  const [runtime, setRuntime] = useState<DashboardRuntimeInfo | null>(null);
  const [callState, setCallState] = useState<CallStateRecord | null>(null);
  const [loading, setLoading] = useState<boolean>(
    normalizeSessionKey(initialKeyOption) !== null,
  );
  const [error, setError] = useState<string | null>(null);

  const mountedRef = useRef<boolean>(false);
  const hasLiveRef = useRef<boolean>(false);
  const requestSeqRef = useRef<number>(0);

  const refresh = useCallback(async (): Promise<void> => {
    const key = sessionKey;
    if (!key) return;

    const sequence = requestSeqRef.current + 1;
    requestSeqRef.current = sequence;

    try {
      const response = await fetch(
        `/api/judge/session?key=${encodeURIComponent(key)}`,
        { cache: "no-store" },
      );
      const body = await readJson(response);

      if (sequence !== requestSeqRef.current || !mountedRef.current) return;

      if (!response.ok) {
        const message =
          errorFrom(body) ??
          (response.status === 404
            ? "Session not found. Open /call to start a call."
            : `Session load failed (${response.status}).`);
        setError(message);
        if (!hasLiveRef.current) {
          setMode("sample");
          setState(SAMPLE_STATE);
          setRuntime(null);
          setCallState(null);
        }
        return;
      }

      if (!isRecord(body) || !isRecord(body.session)) {
        throw new Error("Malformed session payload.");
      }

      const payload = body as unknown as JudgeSessionPayload;
      const nextState = buildJudgeDashboardState({
        sessionKey: key,
        payload,
        runtime: payload.runtime,
        callState: payload.callState,
        now: new Date(),
      });

      setState(nextState);
      setRuntime(payload.runtime);
      setCallState(payload.callState);
      setMode("live");
      setError(null);
      hasLiveRef.current = true;
    } catch (cause) {
      if (sequence !== requestSeqRef.current || !mountedRef.current) return;
      setError(
        cause instanceof Error && cause.message.length > 0
          ? cause.message
          : "Could not reach the session API.",
      );
      if (!hasLiveRef.current) {
        setMode("sample");
        setState(SAMPLE_STATE);
        setRuntime(null);
        setCallState(null);
      }
    } finally {
      if (sequence === requestSeqRef.current && mountedRef.current) {
        setLoading(false);
      }
    }
  }, [sessionKey]);

  useEffect(() => {
    mountedRef.current = true;
    hasLiveRef.current = false;

    const key = resolveSessionKey(initialKeyOption);
    setSessionKey(key);

    // Never show sample values under a LIVE badge. Start in sample mode and
    // switch to live only after the first successful payload arrives.
    setMode("sample");
    setState(SAMPLE_STATE);
    setRuntime(null);
    setCallState(null);

    if (key) {
      setError(null);
      setLoading(true);
    } else {
      setError(null);
      setLoading(false);
    }

    return () => {
      mountedRef.current = false;
    };
  }, [initialKeyOption]);

  useEffect(() => {
    if (!sessionKey) return;

    const tick = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      void refresh();
    };

    void refresh();
    const timer = window.setInterval(tick, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (!document.hidden) {
        void refresh();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      requestSeqRef.current += 1;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [sessionKey, refresh]);

  const resetMemory = useCallback(async (): Promise<DashboardActionResult> => {
    if (!sessionKey || mode === "sample") {
      return { ok: false, message: NO_LIVE_SESSION };
    }

    try {
      const response = await fetch("/api/session/reset", {
        method: "POST",
        cache: "no-store",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionKey }),
      });
      const body = await readJson(response);

      if (!response.ok) {
        return {
          ok: false,
          message:
            errorFrom(body) ?? `Session reset failed (${response.status}).`,
        };
      }

      await refresh();
      return { ok: true, message: "Session reset to Call 01." };
    } catch {
      return { ok: false, message: "Session reset request failed." };
    }
  }, [mode, refresh, sessionKey]);

  const triggerCallback = useCallback(
    async (pin: string): Promise<DashboardActionResult> => {
      if (!sessionKey || mode === "sample") {
        return { ok: false, message: NO_LIVE_SESSION };
      }

      const headers: Record<string, string> = {
        "content-type": "application/json",
      };
      const trimmedPin = pin.trim();
      if (trimmedPin.length > 0) {
        headers["x-judge-pin"] = trimmedPin;
      }

      try {
        const response = await fetch("/api/judge/callback", {
          method: "POST",
          cache: "no-store",
          headers,
          body: JSON.stringify({ sessionKey }),
        });
        const body = await readJson(response);

        if (response.status === 200) {
          const sid =
            isRecord(body) && typeof body.sid === "string" ? body.sid : "";
          return {
            ok: true,
            message: sid
              ? `Callback placed (SID ${sid}).`
              : "Callback placed.",
          };
        }

        if (response.status === 501) {
          return { ok: false, message: "Twilio is not configured." };
        }

        if (response.status === 401 || response.status === 403) {
          return { ok: false, message: "Judge PIN required or invalid." };
        }

        if (response.status === 429) {
          const retryValue = isRecord(body)
            ? body.retryAfterSeconds
            : undefined;
          const retryAfter =
            typeof retryValue === "number" && Number.isFinite(retryValue)
              ? Math.max(0, Math.round(retryValue))
              : 60;
          return {
            ok: false,
            message: `Rate limited. Retry in ${retryAfter}s.`,
          };
        }

        if (response.status === 502) {
          return { ok: false, message: "Twilio call failed." };
        }

        const detail = errorFrom(body);
        return {
          ok: false,
          message: detail
            ? `Callback failed: ${detail}.`
            : `Callback failed (${response.status}).`,
        };
      } catch {
        return { ok: false, message: "Callback request failed." };
      }
    },
    [mode, sessionKey],
  );

  const exportJson = useCallback(async (): Promise<DashboardActionResult> => {
    const key = sessionKey;
    if (!key || mode === "sample") {
      return { ok: false, message: NO_LIVE_SESSION };
    }

    try {
      const encoded = encodeURIComponent(key);
      const [sessionResponse, transcriptResponse] = await Promise.all([
        fetch(`/api/judge/session?key=${encoded}`, { cache: "no-store" }),
        fetch(`/api/session/transcript?key=${encoded}`, { cache: "no-store" }),
      ]);

      const sessionBody = await readJson(sessionResponse);

      if (!sessionResponse.ok || !transcriptResponse.ok) {
        const detail = errorFrom(sessionBody);
        const status = !sessionResponse.ok
          ? sessionResponse.status
          : transcriptResponse.status;
        return {
          ok: false,
          message: detail ?? `Export failed (${status}).`,
        };
      }

      if (!isRecord(sessionBody) || !isRecord(sessionBody.session)) {
        return {
          ok: false,
          message: "Export failed: malformed session payload.",
        };
      }

      const transcriptText = await transcriptResponse
        .text()
        .catch(() => "");
      const payload = sessionBody as unknown as JudgeSessionPayload;

      const exported = {
        exportedAt: new Date().toISOString(),
        sessionKey: key,
        session: payload.session,
        runtime: payload.runtime,
        callState: payload.callState,
        nodes: payload.nodes,
        turns: payload.turns,
        gates: payload.gates,
        events: payload.events,
        latency: payload.latency,
        transcriptText,
      };

      const blob = new Blob([JSON.stringify(exported, null, 2)], {
        type: "application/json",
      });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `off-by-one-${sanitizeKey(key)}.json`;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);

      return { ok: true, message: "Exported session JSON." };
    } catch {
      return { ok: false, message: "Export failed." };
    }
  }, [mode, sessionKey]);

  return {
    state,
    mode,
    sessionKey,
    runtime,
    callState,
    loading,
    error,
    refresh,
    resetMemory,
    triggerCallback,
    exportJson,
  };
}

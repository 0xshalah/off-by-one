"use client";

/**
 * Live polling hook for the judge dashboard.
 *
 * The hook owns no database access. It polls the judge session API while the
 * tab is visible, maps the payload through the dashboard adapter, and exposes
 * the judge actions (reset, callback, export, unlock, lock). In sample mode it
 * renders the static mock state and refuses actions that need a live session.
 *
 * Access states:
 * - "ok": the signed owner or judge cookie authorized the session payload.
 * - "locked": the API returned 403 JUDGE_REQUIRED (PSTN record behind a key).
 * - "unauthorized": the API returned 401 SESSION_REQUIRED (no owner cookie).
 *
 * While the session is not "ok" the dashboard panels are hidden by the page;
 * sample data is never presented as the locked session.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import sampleDashboardMock from "@/content/dashboard-mock-state.json";
import type { JudgeDashboardState } from "@/components/dashboard/dashboard.types";
import type {
  HttpSecurityCode,
  SecurityAuditEvent,
} from "@/components/security/security.types";
import { buildJudgeDashboardState } from "@/lib/dashboard-adapter";
import {
  bootstrapSessionKey,
  createSessionKey,
  ensureSessionKey,
  normalizeSessionKey,
  readStoredSessionKey,
} from "@/lib/session-key";
import type {
  CallStateRecord,
  DashboardRuntimeInfo,
  JudgeSessionPayload,
} from "@/lib/types";

export type DashboardMode = "live" | "sample";
export type JudgeAccessStatus = "ok" | "locked" | "unauthorized";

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
  accessStatus: JudgeAccessStatus;
  unlockJudge: (key: string) => Promise<DashboardActionResult>;
  lockJudge: () => Promise<void>;
  unlockPending: boolean;
  unlockError: string | null;
  fallbackSessionKey: string | null;
  auditLog: SecurityAuditEvent[];
  judgeAuthorized: boolean;
  cooldownSec: number;
  refresh: () => Promise<void>;
  resetMemory: () => Promise<DashboardActionResult>;
  triggerCallback: (pin: string) => Promise<DashboardActionResult>;
  exportJson: () => Promise<DashboardActionResult>;
  exportPreview: Record<string, unknown> | null;
  previewJson: () => Promise<DashboardActionResult>;
  clearExportPreview: () => void;
}

type ExportPayloadResult =
  | { ok: true; payload: Record<string, unknown> }
  | { ok: false; message: string };

const POLL_INTERVAL_MS = 2500;
const UNLOCK_RATE_LIMIT_FALLBACK_S = 60;

const SAMPLE_STATE = sampleDashboardMock as unknown as JudgeDashboardState;

const NO_LIVE_SESSION = "No live session. Open /call first.";

/** Browser keys use `client:web_<uuid>` and never need a judge access key. */
export function isBrowserSessionKey(key: string): boolean {
  return key.startsWith("client:web_");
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

    return readStoredSessionKey();
  } catch {
    return null;
  }
}

/**
 * The zero-login browser key offered by the unlock panel. A stored browser key
 * wins. A stored or `?session=` E.164 value must never be offered as a browser
 * session, and `ensureSessionKey()` would adopt it, so only a keyless cold visit
 * creates and stores a browser key.
 */
function resolveFallbackSessionKey(): string | null {
  if (typeof window === "undefined") return null;

  const stored = readStoredSessionKey();
  if (stored && isBrowserSessionKey(stored)) return stored;

  let urlKey: string | null = null;
  try {
    const params = new URLSearchParams(window.location.search);
    urlKey = normalizeSessionKey(params.get("session") || params.get("key"));
  } catch {
    urlKey = null;
  }

  if (urlKey !== null) return null;
  if (stored !== null) return createSessionKey();

  return ensureSessionKey();
}

/**
 * Browser sessions sign the owner cookie server side before the first read.
 * PSTN keys never bootstrap: they need the explicit judge unlock instead.
 */
async function bootstrapOwnerCookie(key: string): Promise<string> {
  if (!isBrowserSessionKey(key)) return key;

  try {
    const bootstrapped: unknown = await bootstrapSessionKey(key);
    if (typeof bootstrapped === "string") {
      return normalizeSessionKey(bootstrapped) ?? key;
    }
  } catch {
    // Keep the original key. The session fetch reports 401/403 if the owner
    // cookie could not be established.
  }

  return key;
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

function retryAfterSeconds(body: unknown): number {
  const value = isRecord(body) ? body.retryAfterSeconds : undefined;
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.round(value))
    : UNLOCK_RATE_LIMIT_FALLBACK_S;
}

/** Maps a response status to the audit codes rendered by the security view. */
function securityCode(status: number): HttpSecurityCode | null {
  if (status === 200) return 200;
  if (status === 401 || status === 403 || status === 429) return status;
  return null;
}

function unlockErrorMessage(status: number, body: unknown): string {
  switch (status) {
    case 401:
      return "Session cookie missing or expired. Re-open the call workspace to re-establish it.";
    case 403:
      return "Judge Access Key rejected. Check the key and try again.";
    case 429:
      return `Too many attempts. Retry in ${retryAfterSeconds(body)}s.`;
    case 503:
      return "Judge access key is not configured.";
    default:
      return errorFrom(body) ?? `Unlock failed (${status}).`;
  }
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
  const [accessStatus, setAccessStatus] = useState<JudgeAccessStatus>("ok");
  const [unlockPending, setUnlockPending] = useState<boolean>(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [fallbackSessionKey, setFallbackSessionKey] = useState<string | null>(
    null,
  );
  const [auditLog, setAuditLog] = useState<SecurityAuditEvent[]>([]);
  const [cooldownSec, setCooldownSec] = useState<number>(0);
  const [exportPreview, setExportPreview] = useState<Record<
    string,
    unknown
  > | null>(null);

  const mountedRef = useRef<boolean>(false);
  const hasLiveRef = useRef<boolean>(false);
  const requestSeqRef = useRef<number>(0);
  const accessStatusRef = useRef<JudgeAccessStatus>("ok");
  const auditSeqRef = useRef<number>(0);
  const verifiedKeyRef = useRef<string | null>(null);

  /**
   * Records a security event the client actually observed. Events are bounded
   * so the audit column stays readable during a long session.
   */
  const appendAudit = useCallback(
    (event: Omit<SecurityAuditEvent, "id" | "time">): void => {
      const now = new Date();
      const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
        .map((part) => String(part).padStart(2, "0"))
        .join(":");
      const id = `ev-${now.getTime()}-${auditSeqRef.current}`;
      auditSeqRef.current += 1;
      const entry: SecurityAuditEvent = { id, time, ...event };
      setAuditLog((previous) => [entry, ...previous].slice(0, 12));
    },
    [],
  );

  const startCooldown = useCallback((seconds: number): void => {
    const next = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
    if (next > 0) {
      setCooldownSec(next);
    }
  }, []);

  const applyAccessStatus = useCallback(
    (next: JudgeAccessStatus, observe = true): void => {
      const previous = accessStatusRef.current;
      accessStatusRef.current = next;
      setAccessStatus(next);

      if (observe && next !== previous && next !== "ok") {
        appendAudit({
          method: "GET",
          path: "/api/judge/session",
          status: next === "unauthorized" ? 401 : 403,
          note:
            next === "unauthorized"
              ? "401 SESSION_REQUIRED (SIGNED COOKIE MISSING)"
              : "403 JUDGE_REQUIRED (JUDGE KEY REQUIRED)",
        });
      }
    },
    [appendAudit],
  );

  // Live second-by-second countdown for a real 429 Retry-After value.
  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((previous) => (previous <= 1 ? 0 : previous - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec]);

  // A preview must never outlive the live payload it was built from. Gating or
  // falling back to sample mode clears it so sample data is never shown as an
  // exported dossier.
  useEffect(() => {
    if (mode === "sample" || accessStatus !== "ok") {
      setExportPreview(null);
    }
  }, [accessStatus, mode]);

  const refresh = useCallback(async (): Promise<void> => {
    const key = sessionKey;
    if (!key) return;

    const sequence = requestSeqRef.current + 1;
    requestSeqRef.current = sequence;

    try {
      const response = await fetch(
        `/api/judge/session?key=${encodeURIComponent(key)}`,
        { cache: "no-store", credentials: "same-origin" },
      );
      const body = await readJson(response);

      if (sequence !== requestSeqRef.current || !mountedRef.current) return;

      if (response.status === 401 || response.status === 403) {
        // The session is gated. Never leave the previous live or sample data on
        // screen as if it belonged to this session.
        const gatedStatus = response.status;
        hasLiveRef.current = false;
        applyAccessStatus(gatedStatus === 401 ? "unauthorized" : "locked", false);
        appendAudit({
          method: "GET",
          path: "/api/judge/session",
          status: gatedStatus,
          note:
            gatedStatus === 401
              ? "401 SESSION_REQUIRED (SIGNED COOKIE MISSING)"
              : "403 JUDGE_REQUIRED (JUDGE KEY REQUIRED)",
        });
        setError(null);
        setUnlockError(null);
        setMode("sample");
        setState(SAMPLE_STATE);
        setRuntime(null);
        setCallState(null);
        return;
      }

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
      setUnlockError(null);
      applyAccessStatus("ok");
      hasLiveRef.current = true;

      if (verifiedKeyRef.current !== key) {
        verifiedKeyRef.current = key;
        appendAudit({
          method: "GET",
          path: "/api/judge/session",
          status: 200,
          note: isBrowserSessionKey(key)
            ? "200 OK (SIGNED SESSION COOKIE VERIFIED)"
            : "200 OK (JUDGE COOKIE VERIFIED)",
        });
      }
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
  }, [appendAudit, applyAccessStatus, sessionKey]);

  useEffect(() => {
    mountedRef.current = true;
    hasLiveRef.current = false;
    verifiedKeyRef.current = null;

    // Resolve the dashboard session first. The fallback helper may create and
    // store a browser key, and that must not turn a cold /judge visit into a
    // live empty session on the first load.
    const key = resolveSessionKey(initialKeyOption);
    setFallbackSessionKey(resolveFallbackSessionKey());
    setSessionKey(null);

    // Never show sample values under a LIVE badge. Start in sample mode and
    // switch to live only after the first successful payload arrives.
    setMode("sample");
    setState(SAMPLE_STATE);
    setRuntime(null);
    setCallState(null);
    setUnlockError(null);

    if (!key) {
      applyAccessStatus("ok", false);
      setError(null);
      setLoading(false);
      return () => {
        mountedRef.current = false;
      };
    }

    // A PSTN key is gated until the session API proves otherwise, so the
    // dashboard panels never flash mock transcript, trust, or nodes.
    applyAccessStatus(isBrowserSessionKey(key) ? "ok" : "locked", false);
    setError(null);
    setLoading(true);

    if (!isBrowserSessionKey(key)) {
      setSessionKey(key);
      return () => {
        mountedRef.current = false;
      };
    }

    let active = true;
    void (async () => {
      const resolved = await bootstrapOwnerCookie(key);
      if (!active || !mountedRef.current) return;
      setSessionKey(resolved);
    })();

    return () => {
      active = false;
      mountedRef.current = false;
    };
  }, [applyAccessStatus, initialKeyOption]);

  useEffect(() => {
    if (!sessionKey) return;

    // Polling is pointless while the session is gated: it only repeats the
    // 401/403. Unlock and lock call refresh() explicitly instead.
    const tick = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (accessStatusRef.current !== "ok") return;
      void refresh();
    };

    void refresh();
    const timer = window.setInterval(tick, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.hidden) return;
      if (accessStatusRef.current !== "ok") return;
      void refresh();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      requestSeqRef.current += 1;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [sessionKey, refresh]);

  const unlockJudge = useCallback(
    async (key: string): Promise<DashboardActionResult> => {
      const nextKey = normalizeSessionKey(key);
      if (!nextKey) {
        const message = "Enter the Judge Access Key.";
        setUnlockError(message);
        return { ok: false, message };
      }

      setUnlockPending(true);
      setUnlockError(null);

      try {
        const response = await fetch("/api/judge/unlock", {
          method: "POST",
          cache: "no-store",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ key: nextKey }),
        });
        const body = await readJson(response);

        if (response.status === 200) {
          applyAccessStatus("ok");
          await refresh();
          if (accessStatusRef.current !== "ok") {
            const message =
              "Judge access was accepted but the session is still restricted.";
            setUnlockError(message);
            return { ok: false, message };
          }
          appendAudit({
            method: "POST",
            path: "/api/judge/unlock",
            status: 200,
            note: "200 OK (JUDGE KEY VERIFIED // HttpOnly)",
          });
          return {
            ok: true,
            message: "Judge Access Key verified. PSTN inspection unlocked.",
          };
        }

        const message = unlockErrorMessage(response.status, body);
        const code = securityCode(response.status) ?? 403;
        if (response.status === 429) {
          startCooldown(retryAfterSeconds(body));
        }
        appendAudit({
          method: "POST",
          path: "/api/judge/unlock",
          status: code,
          note:
            response.status === 429
              ? `429 TOO MANY REQUESTS (RETRY IN ${retryAfterSeconds(body)}S)`
              : `${response.status} JUDGE KEY REJECTED`,
        });
        if (response.status === 401) {
          applyAccessStatus("unauthorized", false);
        } else if (response.status === 403) {
          applyAccessStatus("locked", false);
        }
        setUnlockError(message);
        return { ok: false, message };
      } catch {
        const message = "Unlock request failed.";
        setUnlockError(message);
        return { ok: false, message };
      } finally {
        if (mountedRef.current) {
          setUnlockPending(false);
        }
      }
    },
    [appendAudit, applyAccessStatus, refresh, startCooldown],
  );

  const lockJudge = useCallback(async (): Promise<void> => {
    let lockStatus: HttpSecurityCode = 200;
    try {
      const response = await fetch("/api/judge/lock", {
        method: "POST",
        cache: "no-store",
        credentials: "same-origin",
      });
      if (response.status === 401) {
        lockStatus = 401;
      } else if (response.status === 403) {
        lockStatus = 403;
      } else if (response.status === 429) {
        lockStatus = 429;
      }
    } catch {
      // Locking is best effort. The local state still hides gated data and the
      // refresh below confirms the server side access status.
    }

    hasLiveRef.current = false;
    verifiedKeyRef.current = null;
    setMode("sample");
    setState(SAMPLE_STATE);
    setRuntime(null);
    setCallState(null);
    setError(null);
    setUnlockError(null);
    applyAccessStatus("locked", false);
    appendAudit({
      method: "POST",
      path: "/api/judge/lock",
      status: lockStatus,
      note:
        lockStatus === 200
          ? "JUDGE SESSION LOCKED (LOCAL STATE APPLIED)"
          : `${lockStatus} RESPONSE (LOCAL LOCK APPLIED)`,
    });

    await refresh();
  }, [appendAudit, applyAccessStatus, refresh]);

  const resetMemory = useCallback(async (): Promise<DashboardActionResult> => {
    if (!sessionKey || mode === "sample") {
      return { ok: false, message: NO_LIVE_SESSION };
    }

    try {
      const response = await fetch("/api/session/reset", {
        method: "POST",
        cache: "no-store",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionKey }),
      });
      const body = await readJson(response);

      if (!response.ok) {
        const code = securityCode(response.status);
        if (code !== null) {
          if (code === 429) {
            startCooldown(retryAfterSeconds(body));
          }
          appendAudit({
            method: "POST",
            path: "/api/session/reset",
            status: code,
            note:
              response.status === 429
                ? `429 TOO MANY REQUESTS (RETRY IN ${retryAfterSeconds(body)}S)`
                : `${response.status} RESET REJECTED`,
          });
        }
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
  }, [appendAudit, mode, refresh, sessionKey, startCooldown]);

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
          credentials: "same-origin",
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
          appendAudit({
            method: "POST",
            path: "/api/judge/callback",
            status: response.status,
            note:
              response.status === 401
                ? "401 SESSION_REQUIRED (CALLBACK REJECTED)"
                : "403 JUDGE_PIN_REQUIRED (CALLBACK REJECTED)",
          });
          return { ok: false, message: "Judge PIN required or invalid." };
        }

        if (response.status === 429) {
          startCooldown(retryAfterSeconds(body));
          appendAudit({
            method: "POST",
            path: "/api/judge/callback",
            status: 429,
            note: `429 TOO MANY REQUESTS (RETRY IN ${retryAfterSeconds(body)}S)`,
          });
          return {
            ok: false,
            message: `Rate limited. Retry in ${retryAfterSeconds(body)}s.`,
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
    [appendAudit, mode, sessionKey, startCooldown],
  );

  /**
   * Builds the exact JSON dossier payload used by both Export JSON and the
   * on-screen preview. Both entry points share this one fetch and shape so the
   * preview can never drift from the downloaded file.
   */
  const buildExportPayload = useCallback(
    async (key: string): Promise<ExportPayloadResult> => {
      try {
        const encoded = encodeURIComponent(key);
        const [sessionResponse, transcriptResponse] = await Promise.all([
          fetch(`/api/judge/session?key=${encoded}`, {
            cache: "no-store",
            credentials: "same-origin",
          }),
          fetch(`/api/session/transcript?key=${encoded}`, {
            cache: "no-store",
            credentials: "same-origin",
          }),
        ]);

        const sessionBody = await readJson(sessionResponse);

        if (!sessionResponse.ok || !transcriptResponse.ok) {
          const detail = errorFrom(sessionBody);
          const status = !sessionResponse.ok
            ? sessionResponse.status
            : transcriptResponse.status;
          const failedPath = !sessionResponse.ok
            ? "/api/judge/session"
            : "/api/session/transcript";
          const code = securityCode(status);
          if (code !== null) {
            if (code === 429) {
              startCooldown(retryAfterSeconds(sessionBody));
            }
            appendAudit({
              method: "GET",
              path: failedPath,
              status: code,
              note:
                status === 429
                  ? `429 TOO MANY REQUESTS (EXPORT BLOCKED)`
                  : `${status} EXPORT BLOCKED`,
            });
          }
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

        const exported: Record<string, unknown> = {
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

        return { ok: true, payload: exported };
      } catch {
        return { ok: false, message: "Export failed." };
      }
    },
    [appendAudit, startCooldown],
  );

  const exportJson = useCallback(async (): Promise<DashboardActionResult> => {
    const key = sessionKey;
    if (!key || mode === "sample") {
      return { ok: false, message: NO_LIVE_SESSION };
    }

    const result = await buildExportPayload(key);
    if (!result.ok) {
      return { ok: false, message: result.message };
    }

    try {
      const blob = new Blob([JSON.stringify(result.payload, null, 2)], {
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
  }, [buildExportPayload, mode, sessionKey]);

  /**
   * Fetches the same dossier payload without downloading it. On any failure the
   * previous preview is dropped, so a stale or sample payload never renders.
   */
  const previewJson = useCallback(async (): Promise<DashboardActionResult> => {
    const key = sessionKey;
    if (!key || mode === "sample" || accessStatus !== "ok") {
      setExportPreview(null);
      return {
        ok: false,
        message:
          accessStatus === "ok"
            ? NO_LIVE_SESSION
            : "Session access is required to preview JSON.",
      };
    }

    const result = await buildExportPayload(key);
    if (!result.ok) {
      setExportPreview(null);
      return { ok: false, message: result.message };
    }

    if (!mountedRef.current) {
      return { ok: false, message: "Export failed." };
    }

    setExportPreview(result.payload);
    return {
      ok: true,
      message: "JSON preview ready. This is the exact payload Export JSON downloads.",
    };
  }, [accessStatus, buildExportPayload, mode, sessionKey]);

  const clearExportPreview = useCallback((): void => {
    setExportPreview(null);
  }, []);

  /**
   * Browser owners and judge-key holders both reach `ok`: the auth guard only
   * returns 200 for a verified owner cookie or a verified judge cookie, and a
   * PSTN key can only succeed through the judge cookie. A cold page with no
   * session is not treated as judge authorized.
   */
  const judgeAuthorized = accessStatus === "ok" && sessionKey !== null;

  return {
    state,
    mode,
    sessionKey,
    runtime,
    callState,
    loading,
    error,
    accessStatus,
    unlockJudge,
    lockJudge,
    unlockPending,
    unlockError,
    fallbackSessionKey,
    auditLog,
    judgeAuthorized,
    cooldownSec,
    refresh,
    resetMemory,
    triggerCallback,
    exportJson,
    exportPreview,
    previewJson,
    clearExportPreview,
  };
}

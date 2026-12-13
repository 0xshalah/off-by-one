"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Download,
  Eye,
  FileText,
  Lock,
  MicOff,
  PhoneCall,
  PhoneOff,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { OffByOneLogo } from "@/components/OffByOneLogo";
import { SecurityAccessView } from "@/components/security/SecurityAccessView";
import { JudgePstnUnlockPanel } from "@/components/security/JudgePstnUnlockPanel";
import { buildSecurityAccessData } from "@/lib/security-access";
import { readStoredSessionKey } from "@/lib/session-key";
import {
  isBrowserSessionKey,
  useLiveJudgeDashboard,
} from "./useLiveJudgeDashboard";
import { JsonDossierPreview } from "./JsonDossierPreview";
import type { GateStatus } from "./dashboard.types";

type DashboardTab = "workspace" | "security";

const TAB_ORDER: DashboardTab[] = ["workspace", "security"];

const TAB_IDS: Record<DashboardTab, string> = {
  workspace: "judge-tab-workspace",
  security: "judge-tab-security",
};

const TAB_PANEL_IDS: Record<DashboardTab, string> = {
  workspace: "judge-panel-workspace",
  security: "judge-panel-security",
};

const WAVEFORM_BARS = [
  16, 26, 40, 22, 52, 30, 44, 20, 32, 16, 28, 48, 72, 44, 60, 28, 54, 34,
  24, 18, 30, 44, 28, 20, 14, 26, 38, 22, 16, 30, 40, 52, 34, 58, 42, 48,
];

export interface JudgeDashboardPageProps {
  initialSessionKey?: string | null;
}

type StatusTone = "success" | "error";

interface StatusNotice {
  tone: StatusTone;
  message: string;
}

function formatMs(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? `${value}ms`
    : "NOT MEASURED";
}

function formatCount(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

/**
 * Only the shape of a session key is shown while the session is gated.
 * PSTN keys render as `+1 (415) ****-0892`, browser keys as
 * `client:web_****abcd`. The full key stays in state for the API calls.
 */
function maskSessionKey(key: string | null): string {
  if (!key) return "NO SESSION";

  if (isBrowserSessionKey(key)) {
    return `client:web_****${key.slice(-4)}`;
  }

  const digits = key.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) {
    return `+1 (${digits.slice(1, 4)}) ****-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ****-${digits.slice(6)}`;
  }

  return key.length <= 4 ? "****" : `****${key.slice(-4)}`;
}

function isPstnSessionKey(key: string | null): boolean {
  return key !== null && !isBrowserSessionKey(key);
}

function gateBadgeClass(status: GateStatus): string {
  switch (status) {
    case "PASSED":
      return "text-[#EFECE6]";
    case "ACTIVE":
      return "border-l-2 border-[#C85A32] bg-[#1B1310] text-[#E8845E]";
    case "FAILED":
      return "border-l-2 border-[#C85A32] bg-[#251411] text-[#E8845E]";
    default:
      return "text-[#7C8792]";
  }
}

function metricTitle(value: number | null): string {
  return value === null
    ? "Not measured for this session."
    : "Measured latency for the latest recorded turn.";
}

/**
 * Off by One: Live Judge Dashboard
 *
 * Read-only monitoring surface for the 5-call state machine, SQLite memory
 * graph, deterministic server gates, latency telemetry, and projected branch.
 * Every value and action comes from useLiveJudgeDashboard. This page never
 * seeds a session, never simulates a call, and never reports unreturned success.
 */
export function JudgeDashboardPage({
  initialSessionKey = null,
}: JudgeDashboardPageProps) {
  const dashboard = useLiveJudgeDashboard({ initialSessionKey });
  const {
    state,
    mode,
    sessionKey: liveSessionKey,
    runtime,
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
  } = dashboard;

  const [tab, setTab] = useState<DashboardTab>("workspace");
  const [notice, setNotice] = useState<StatusNotice | null>(null);
  const [judgeKeyInput, setJudgeKeyInput] = useState("");
  const [pendingAction, setPendingAction] = useState<
    "reset" | "callback" | "export" | "preview" | null
  >(null);
  const [resetArmed, setResetArmed] = useState(false);
  const [pin, setPin] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [stepperFocus, setStepperFocus] = useState<number | null>(null);
  const stepRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const resetButtonRef = useRef<HTMLButtonElement | null>(null);
  const confirmResetRef = useRef<HTMLButtonElement | null>(null);
  const resetInteractedRef = useRef(false);

  // The hook's top-level key is null until a live session exists. Keep the
  // adapter's state.sessionKey as a fallback only once live mode is confirmed,
  // otherwise sample mode would advertise the mock key as a real session.
  const sessionKey: string | null = liveSessionKey;
  const accessGranted = accessStatus === "ok";
  const sampleMode = mode === "sample";
  const maskedSessionKey = maskSessionKey(sessionKey);
  const bearerTag =
    sessionKey === null
      ? "BEARER: NONE"
      : isPstnSessionKey(sessionKey)
        ? "BEARER: E.164 / PSTN"
        : "BEARER: WEBRTC / BROWSER";
  const restrictionMessage =
    accessStatus === "unauthorized"
      ? "Session access required. The signed session cookie is missing or expired. Enter the Judge Access Key, or start a browser call to establish a zero-login browser session."
      : "This PSTN session is restricted. Enter the Judge Access Key to inspect the isolated call transcript, SQLite memory nodes, and reset controls. Browser sessions stay open without a login.";
  const callActive = state.callActive;
  const callStatusLabel =
    state.callStatus === "active"
      ? "CALL ACTIVE"
      : state.callStatus === "ended"
        ? "CALL ENDED"
        : "NO CALL";
  const clampedTrust = Math.min(100, Math.max(0, state.trust));

  const chapterCount = state.chapters.length;
  const activeIndex =
    chapterCount > 0
      ? Math.min(Math.max(state.activeChapter - 1, 0), chapterCount - 1)
      : 0;
  const rovingIndex =
    stepperFocus === null || stepperFocus >= chapterCount
      ? activeIndex
      : stepperFocus;

  const selectedNode =
    state.memoryNodes.find((node) => node.id === selectedNodeId) ??
    state.memoryNodes[0] ??
    null;

  const histogram = state.latency.histogram;
  const histogramPeakIndex = histogram.reduce(
    (peak, value, index) => (value > histogram[peak] ? index : peak),
    0,
  );
  const histogramLabel = `Turn latency histogram. p50 ${state.latency.p50TurnMs} milliseconds, p95 ${state.latency.p95TurnMs} milliseconds.`;

  const lastTranscriptTurn =
    state.transcript.length > 0
      ? state.transcript[state.transcript.length - 1]
      : null;
  const lastTurnLine = lastTranscriptTurn
    ? `${lastTranscriptTurn.timestamp} ${
        lastTranscriptTurn.role === "mira"
          ? "MIRA"
          : lastTranscriptTurn.role === "caller"
            ? "CALLER"
            : "SYSTEM"
      }: ${lastTranscriptTurn.text}`
    : null;

  const securityData = buildSecurityAccessData({
    sessionKey,
    accessStatus,
    chapter: state.activeChapter,
    trust: state.trust,
    lastTurn: lastTurnLine,
    callStateActive: state.callActive,
    callStateTimer: state.callTimer,
    auditLog,
    fallbackSessionKey,
    isPstn: isPstnSessionKey(sessionKey),
    maskedNumber: maskedSessionKey,
    judgeAuthorized,
    cooldownSec,
  });

  useEffect(() => {
    if (!resetArmed) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setResetArmed(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [resetArmed]);

  useEffect(() => {
    if (!resetInteractedRef.current) {
      return;
    }
    if (resetArmed) {
      confirmResetRef.current?.focus();
    } else {
      resetButtonRef.current?.focus();
    }
  }, [resetArmed]);

  const runAction = async (
    action: "reset" | "callback" | "export" | "preview",
    run: () => Promise<{ ok: boolean; message: string }>,
  ) => {
    setPendingAction(action);
    setNotice(null);
    try {
      const result = await run();
      setNotice({
        tone: result.ok ? "success" : "error",
        message: result.message,
      });
    } catch (cause) {
      setNotice({
        tone: "error",
        message:
          cause instanceof Error
            ? cause.message
            : "The action could not be completed.",
      });
    } finally {
      setPendingAction(null);
    }
  };

  const armReset = () => {
    resetInteractedRef.current = true;
    setResetArmed(true);
    setNotice(null);
  };

  const handleReset = () => {
    if (!resetArmed) {
      armReset();
      return;
    }
    setResetArmed(false);
    void runAction("reset", resetMemory);
  };

  const cancelReset = () => {
    resetInteractedRef.current = true;
    setResetArmed(false);
  };

  const handleCallback = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void runAction("callback", () => triggerCallback(pin));
  };

  const handleExport = () => {
    void runAction("export", exportJson);
  };

  const handlePreview = () => {
    if (!accessGranted || sampleMode || !sessionKey) {
      setNotice({
        tone: "error",
        message: sampleMode
          ? "JSON preview requires a live session. Open /call or start a browser call first."
          : "Unlock this session before previewing JSON.",
      });
      return;
    }
    void runAction("preview", previewJson);
  };

  /**
   * Manual-activation tablist. Arrow keys, Home, and End move focus only;
   * Enter or Space activates the focused tab. Arrow keys wrap in both
   * directions across the two views.
   */
  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let next = index;
    switch (event.key) {
      case "ArrowLeft":
        next = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
        break;
      case "ArrowRight":
        next = (index + 1) % TAB_ORDER.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = TAB_ORDER.length - 1;
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        setTab(TAB_ORDER[index]);
        return;
      default:
        return;
    }
    event.preventDefault();
    tabRefs.current[next]?.focus();
  };

  const handleUnlock = () => {
    void (async () => {
      setNotice(null);
      const result = await unlockJudge(judgeKeyInput);
      if (result.ok) {
        setJudgeKeyInput("");
        setNotice({ tone: "success", message: result.message });
      }
    })();
  };

  const handleLock = () => {
    void (async () => {
      setJudgeKeyInput("");
      setNotice(null);
      await lockJudge();
    })();
  };

  const handleSwitchToBrowserSession = () => {
    const stored = readStoredSessionKey();
    const target =
      fallbackSessionKey ??
      (stored && isBrowserSessionKey(stored) ? stored : null);
    if (!target) return;
    window.location.assign(`/judge?session=${encodeURIComponent(target)}`);
  };

  const focusStepAt = (index: number) => {
    if (chapterCount === 0) {
      return;
    }
    const next = ((index % chapterCount) + chapterCount) % chapterCount;
    setStepperFocus(next);
    stepRefs.current[next]?.focus();
  };

  const handleStepperKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let next = index;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        next = index + 1;
        break;
      case "ArrowLeft":
      case "ArrowUp":
        next = index - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = chapterCount - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    focusStepAt(next);
  };

  const status =
    notice ?? (error ? { tone: "error" as const, message: error } : null);

  return (
    <div className="obo-dashboard-grid flex min-h-screen flex-col bg-[#111417] text-[#EFECE6] selection:bg-[#C85A32]/30 selection:text-[#EFECE6]">
      <h1 className="sr-only">Live Judge Dashboard</h1>

      <a
        href="#judge-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:inline-flex focus:min-h-[40px] focus:items-center focus:border focus:border-[#C85A32] focus:bg-[#1B1310] focus:px-4 focus:font-mono focus:text-[10px] focus:uppercase focus:tracking-[0.12em] focus:text-[#EFECE6] focus:outline-2 focus:outline-offset-2 focus:outline-[#EFECE6]"
      >
        Skip to dashboard
      </a>

      {/* TOP ARCHITECTURAL NAVIGATION, MODE, SESSION, AND ACTIONS */}
      <header className="z-40 border-b border-[#262C33] bg-[#111417] lg:sticky lg:top-0">
        <div className="mx-auto w-full max-w-[1440px] px-3 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <a
                href="/"
                aria-label="Off by One home"
                className="inline-flex shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
              >
                <OffByOneLogo variant="compact" theme="dark" size={26} />
              </a>
              <span className="hidden font-mono text-[10px] uppercase tracking-[0.12em] text-[#7C8792] sm:inline">
                / LIVE JUDGE DASHBOARD
              </span>
              <div
                role="tablist"
                aria-label="Dashboard views"
                className="flex items-stretch border border-[#262C33] bg-[#13171B]"
              >
                <button
                  type="button"
                  role="tab"
                  id={TAB_IDS.workspace}
                  aria-selected={tab === "workspace"}
                  aria-controls={TAB_PANEL_IDS.workspace}
                  tabIndex={tab === "workspace" ? 0 : -1}
                  ref={(element) => {
                    tabRefs.current[0] = element;
                  }}
                  onClick={() => setTab("workspace")}
                  onKeyDown={(event) => handleTabKeyDown(event, 0)}
                  className={`min-h-[34px] border-b-2 px-2.5 font-mono text-[9px] uppercase tracking-[0.08em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32] sm:text-[10px] ${
                    tab === "workspace"
                      ? "border-b-[#C85A32] bg-[#161B20] text-[#EFECE6]"
                      : "border-b-transparent text-[#A6B0B9] hover:text-[#EFECE6]"
                  }`}
                >
                  Workspace
                </button>
                <button
                  type="button"
                  role="tab"
                  id={TAB_IDS.security}
                  aria-selected={tab === "security"}
                  aria-controls={TAB_PANEL_IDS.security}
                  tabIndex={tab === "security" ? 0 : -1}
                  ref={(element) => {
                    tabRefs.current[1] = element;
                  }}
                  onClick={() => setTab("security")}
                  onKeyDown={(event) => handleTabKeyDown(event, 1)}
                  className={`min-h-[34px] border-b-2 border-l border-l-[#262C33] px-2.5 font-mono text-[9px] uppercase tracking-[0.08em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32] sm:text-[10px] ${
                    tab === "security"
                      ? "border-b-[#C85A32] bg-[#161B20] text-[#EFECE6]"
                      : "border-b-transparent text-[#A6B0B9] hover:text-[#EFECE6]"
                  }`}
                >
                  Security &amp; Access
                </button>
              </div>
            </div>

            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {sampleMode ? (
                <span className="inline-flex items-center gap-1.5 border-2 border-[#C85A32] bg-[#EFECE6] px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#111417]">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2 w-2 bg-[#B24822]"
                  />
                  SAMPLE DATA / NOT LIVE
                  <span className="sr-only">
                    Illustrative sample data. This page is not showing a live
                    call.
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 border border-[#C85A32] bg-[#1B1310] px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#EFECE6]">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2 w-2 bg-[#C85A32]"
                  />
                  LIVE DATA
                </span>
              )}

              {!sampleMode && runtime?.simulated ? (
                <span
                  className="inline-flex items-center border border-[#2E363E] bg-[#13171B] px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#A6B0B9]"
                  title="No live Twilio or LLM providers are configured. Turns may come from the simulation endpoint."
                >
                  SIM
                </span>
              ) : null}

              {loading && (
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#A6B0B9]">
                  SYNCING
                </span>
              )}

              <div className="flex min-w-0 flex-col justify-center">
                <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#7C8792]">
                  SESSION
                </span>
                {sessionKey ? (
                  <code
                    title={accessGranted ? sessionKey : maskedSessionKey}
                    className="max-w-[210px] truncate font-mono text-[11px] text-[#EFECE6]"
                  >
                    {accessGranted ? sessionKey : maskedSessionKey}
                  </code>
                ) : (
                  <span className="flex min-w-0 flex-col">
                    <span className="font-mono text-[11px] font-semibold text-[#E8845E]">
                      NO SESSION
                    </span>
                    <a
                      href="/call"
                      className="font-mono text-[9px] uppercase tracking-[0.06em] text-[#C8D1D9] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                    >
                      Open /call to create one
                    </a>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => void refresh()}
                disabled={loading || !sessionKey}
                aria-label="Refresh dashboard"
                title={
                  sessionKey
                    ? "Refresh dashboard"
                    : "Open /call to create a session first"
                }
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-[2px] border border-[#36404A] bg-[#161B20] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RefreshCw
                  aria-hidden="true"
                  strokeWidth={1.75}
                  className={`h-3.5 w-3.5 ${
                    loading ? "motion-safe:animate-spin" : ""
                  }`}
                />
              </button>

              {accessGranted && isPstnSessionKey(sessionKey) && !sampleMode ? (
                <button
                  type="button"
                  onClick={handleLock}
                  title="Clear the judge access cookie and re-lock this PSTN session."
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border border-[#36404A] bg-[#161B20] px-2.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#A6B0B9] transition-colors hover:border-[#C85A32] hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                >
                  <Lock
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                  />
                  <span>Lock</span>
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
            {accessGranted && chapterCount > 0 ? (
              <div
                role="group"
                aria-label="Five-call progress. Read only."
                className="grid w-full min-w-0 grid-cols-5 border border-[#262C33] bg-[#13171B] xl:max-w-[620px]"
              >
                {state.chapters.map((chapter, index) => {
                  const isActive = index === activeIndex;
                  const isComplete = index < activeIndex;
                  return (
                    <button
                      key={chapter.number}
                      ref={(element) => {
                        stepRefs.current[index] = element;
                      }}
                      type="button"
                      aria-current={isActive ? "step" : undefined}
                      tabIndex={index === rovingIndex ? 0 : -1}
                      title={`Chapter ${chapter.number}: ${chapter.title}. Interrupt sensitivity ${chapter.interruptSensitivity}.`}
                      // Local roving focus only. Clicking never mutates session state.
                      onClick={() => setStepperFocus(index)}
                      onKeyDown={(event) => handleStepperKeyDown(event, index)}
                      className={`relative min-w-0 border-r border-[#262C33] px-1.5 py-2 text-left font-mono text-[9px] uppercase tracking-[0.06em] last:border-r-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32] sm:px-3 sm:text-[10px] ${
                        isActive
                          ? "bg-[#161B20] text-[#EFECE6]"
                          : isComplete
                            ? "text-[#A6B0B9] hover:bg-[#151A1F] hover:text-[#EFECE6]"
                            : "text-[#7C8792] hover:bg-[#151A1F] hover:text-[#EFECE6]"
                      }`}
                    >
                      <span className="sr-only">
                        {isActive
                          ? "Current step. "
                          : isComplete
                            ? "Completed step. "
                            : "Upcoming step. "}
                      </span>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 top-0 h-[2px] bg-[#C85A32]"
                        />
                      )}
                      <span className="flex items-center justify-between gap-2">
                        <span
                          className={
                            isActive || isComplete
                              ? "text-[#E8845E]"
                              : "text-[#7C8792]"
                          }
                        >
                          {chapter.number}
                        </span>
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="inline-block h-1.5 w-1.5 bg-[#C85A32]"
                          />
                        )}
                        {isComplete && (
                          <span
                            aria-hidden="true"
                            className="inline-block h-1.5 w-1.5 bg-[#A6B0B9]"
                          />
                        )}
                      </span>
                      <span className="mt-0.5 block truncate">
                        {chapter.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="w-full border border-[#262C33] bg-[#13171B] px-3 py-2 font-mono text-[11px] text-[#7C8792]">
                Chapter progress is unavailable.
              </p>
            )}

            <div className="flex w-full flex-wrap items-center gap-2 xl:w-auto">
              <form
                onSubmit={handleCallback}
                className="flex min-w-0 flex-wrap items-center gap-1.5"
              >
                <label htmlFor="judge-pin" className="sr-only">
                  Judge PIN (optional)
                </label>
                <input
                  id="judge-pin"
                  name="judge-pin"
                  type="password"
                  value={pin}
                  onChange={(event) => setPin(event.target.value)}
                  placeholder="PIN (OPTIONAL)"
                  aria-label="Judge PIN"
                  autoComplete="off"
                  spellCheck={false}
                  className="h-[38px] w-[122px] rounded-[2px] border border-[#36404A] bg-[#161B20] px-2 font-mono text-[11px] text-[#EFECE6] placeholder:text-[#7C8792] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                />
                <button
                  type="submit"
                  disabled={sampleMode || !sessionKey || pendingAction === "callback"}
                  aria-busy={pendingAction === "callback"}
                  title="Triggers an outbound browser callback for this session. PSTN callbacks require a phone number and are not available in this field. A configured judge PIN is verified server-side."
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[2px] border border-[#B24822] bg-[#B24822] px-3.5 text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EFECE6] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <PhoneCall
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                  />
                  <span>Trigger Callback</span>
                </button>
              </form>

              {resetArmed ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    ref={confirmResetRef}
                    onClick={handleReset}
                    disabled={sampleMode || !sessionKey || pendingAction === "reset"}
                    aria-busy={pendingAction === "reset"}
                    title="Clears stored memory for this session and resets it to Call 01."
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[2px] border border-[#C85A32] bg-[#1B1310] px-3 font-mono text-xs text-[#E8845E] transition-colors hover:bg-[#251411] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RotateCcw
                      aria-hidden="true"
                      className="h-3.5 w-3.5"
                      strokeWidth={1.75}
                    />
                    <span>Confirm reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={cancelReset}
                    className="inline-flex min-h-[38px] items-center rounded-[2px] border border-[#36404A] bg-[#161B20] px-3 font-mono text-xs text-[#EFECE6] transition-colors hover:border-[#55616D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  ref={resetButtonRef}
                  onClick={armReset}
                  title="Clears stored memory for this session after an inline confirmation."
                  disabled={sampleMode || !sessionKey}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[2px] border border-[#36404A] bg-[#161B20] px-3 font-mono text-xs text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                >
                  <RotateCcw
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-[#A6B0B9]"
                    strokeWidth={1.75}
                  />
                  <span>Reset Memory</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {accessGranted && sampleMode && (
        <div className="sticky top-0 z-30 border-b border-[#C85A32] bg-[#1B1310] lg:static">
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 sm:px-6">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#E8845E]">
              SAMPLE DATA / NOT LIVE
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.04em] text-[#A6B0B9]">
              Illustrative values. No live call is connected.
            </span>
          </div>
        </div>
      )}

      {status && (
        <div
          role="status"
          aria-live="polite"
          className={`border-b ${
            status.tone === "error"
              ? "border-[#C85A32] bg-[#251411]"
              : "border-[#36404A] bg-[#13171B]"
          }`}
        >
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2 font-mono text-[11px] sm:px-6">
            <span
              className={`min-w-0 break-words ${
                status.tone === "error" ? "text-[#E8845E]" : "text-[#EFECE6]"
              }`}
            >
              {status.message}
            </span>
            {notice && (
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Dismiss status message"
                className="shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] text-[#A6B0B9] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      )}

      {/* MAIN 3-COLUMN WORKSPACE SHELL */}
      <main
        id="judge-main"
        tabIndex={-1}
        aria-busy={loading}
        className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 border-x border-[#262C33] lg:grid-cols-12"
      >
        {tab !== "workspace" ? (
          <div
            id={TAB_PANEL_IDS.workspace}
            role="tabpanel"
            aria-labelledby={TAB_IDS.workspace}
            hidden
          />
        ) : null}
        {tab !== "security" ? (
          <div
            id={TAB_PANEL_IDS.security}
            role="tabpanel"
            aria-labelledby={TAB_IDS.security}
            hidden
          />
        ) : null}
        <div
          role="tabpanel"
          id={TAB_PANEL_IDS[tab]}
          aria-labelledby={TAB_IDS[tab]}
          tabIndex={0}
          className="grid w-full grid-cols-1 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32] lg:col-span-12 lg:grid-cols-12"
        >
        {accessGranted ? (
          tab === "security" ? (
            <SecurityAccessView
              data={securityData}
              authorized={judgeAuthorized}
              judgeKeyInput={judgeKeyInput}
              onJudgeKeyChange={setJudgeKeyInput}
              onUnlock={handleUnlock}
              onLock={handleLock}
              onSwitchToBrowserSession={handleSwitchToBrowserSession}
              unlockError={unlockError}
              isUnlocking={unlockPending}
              cooldownSec={cooldownSec}
              onOpenWorkspace={() => setTab("workspace")}
            />
          ) : (
            <>
        {/* COLUMN 1: 01 // LIVE CALL AND TRANSCRIPT */}
        <section
          aria-labelledby="panel-live-call"
          className="flex flex-col justify-between border-b border-[#262C33] lg:col-span-4 lg:border-b-0 lg:border-r"
        >
          <div>
            <div className="border-b border-[#262C33] bg-[#13171B] px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#EFECE6]">
              <h2 id="panel-live-call">01 // LIVE CALL &amp; TRANSCRIPT</h2>
            </div>

            <div className="p-5">
              {/* Active line header. No local call state is simulated. */}
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[#262C33] bg-[#14191E] px-3.5 py-2.5 font-mono text-[11px]">
                <span className="min-w-0 truncate text-[#EFECE6]">
                  {state.lineLabel}
                </span>
                <span className="ml-2 inline-flex shrink-0 items-center gap-2 text-[#EFECE6]">
                  <span>{state.callTimer}</span>
                  <span
                    aria-hidden="true"
                    className={`inline-block h-2 w-2 rounded-none ${
                      callActive ? "bg-[#C85A32]" : "bg-[#55616D]"
                    }`}
                  />
                  <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-[#A6B0B9]">
                    {callStatusLabel}
                  </span>
                </span>
              </div>

              {/* Decorative acoustic meter. Live audio belongs to /call. */}
              <div
                aria-hidden="true"
                className="mt-3 flex h-20 items-center justify-between gap-[3px] border border-[#262C33] bg-[#111417] px-3"
              >
                {WAVEFORM_BARS.map((percent, index) => (
                  <span
                    key={index}
                    style={{ height: `${Math.max(8, Math.round(percent * 0.55))}%` }}
                    className={`obo-anim-bar block w-[2.5px] rounded-none ${
                      index % 4 === 2
                        ? "bg-[#EFECE6] opacity-60"
                        : "bg-[#C85A32] opacity-70"
                    }`}
                  />
                ))}
              </div>
              <p className="mb-4 mt-2 font-mono text-[9px] uppercase tracking-[0.08em] text-[#7C8792]">
                SIGNAL METER | LIVE AUDIO MONITORING IN THE CALL WORKSPACE
              </p>

              {/* Disabled audio controls. The real controls live in /call. */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled
                  title="Audio controls live in /call"
                  className="inline-flex min-h-[40px] cursor-not-allowed items-center justify-center gap-2 rounded-[2px] border border-[#36404A] bg-[#161B20] font-mono text-xs text-[#EFECE6] opacity-50"
                >
                  <MicOff
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-[#A6B0B9]"
                    strokeWidth={1.75}
                  />
                  <span>Mute</span>
                </button>

                <button
                  type="button"
                  disabled
                  title="Audio controls live in /call"
                  className="inline-flex min-h-[40px] cursor-not-allowed items-center justify-center gap-2 rounded-[2px] border border-[#C85A32]/75 bg-transparent font-mono text-xs text-[#E8845E] opacity-50"
                >
                  <PhoneOff
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                  />
                  <span>End Call</span>
                </button>
              </div>

              <a
                href="/call"
                className="mt-2.5 inline-flex min-h-[36px] w-full items-center justify-center gap-2 rounded-[2px] border border-[#C85A32] bg-transparent px-3 font-mono text-xs text-[#E8845E] transition-colors hover:bg-[#1B1310] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
              >
                <PhoneCall
                  aria-hidden="true"
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                />
                <span>Open call workspace</span>
              </a>

              {/* Transcript stream */}
              <div
                role="log"
                aria-live="polite"
                aria-relevant="additions text"
                className="obo-scroll mt-5 max-h-[380px] space-y-3.5 overflow-y-auto pr-1 font-mono text-xs leading-[1.6]"
              >
                {state.transcript.length === 0 ? (
                  <p className="border border-[#262C33] bg-[#14191E] px-3 py-3 text-[11px] text-[#7C8792]">
                    No transcript turns recorded yet.
                  </p>
                ) : (
                  state.transcript.map((turn) => {
                    if (turn.role === "system_event") {
                      return (
                        <div
                          key={turn.id}
                          className="border border-[#C85A32]/70 border-l-[3px] border-l-[#C85A32] bg-[#1B1310] px-3 py-2 text-[11px] text-[#EFECE6]"
                        >
                          {turn.text}
                        </div>
                      );
                    }
                    return (
                      <div
                        key={turn.id}
                        className="grid grid-cols-[44px_minmax(0,1fr)] gap-2"
                      >
                        <span className="text-[#7C8792]">
                          {turn.timestamp}
                        </span>
                        <p className="min-w-0 break-words text-[#C8D1D9]">
                          <strong className="mr-1.5 text-[#EFECE6]">
                            {turn.role === "mira" ? "MIRA:" : "CALLER:"}
                          </strong>
                          &ldquo;{turn.text}&rdquo;
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-[#262C33] bg-[#13171B] px-5 py-3 font-mono text-[10px] uppercase tracking-[0.06em] text-[#7C8792]">
            <span className="block break-words">
              TTFT {formatMs(state.latency.llmTtftMs).toUpperCase()} | TTS{" "}
              {formatMs(state.latency.ttsFirstByteMs).toUpperCase()} | STREAM:
              TWILIO CONVERSATION RELAY | CODEC: {state.latency.streamCodec}
            </span>
          </div>
        </section>

        {/* COLUMN 2: 02 // MEMORY GRAPH AND 03 // TRUST ENGINE */}
        <div className="flex flex-col border-b border-[#262C33] lg:col-span-5 lg:border-b-0 lg:border-r">
          <section
            aria-labelledby="panel-memory-graph"
            className="border-b border-[#262C33]"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[#262C33] bg-[#13171B] px-5 py-3 font-mono text-[11px] uppercase tracking-[0.12em]">
              <h2
                id="panel-memory-graph"
                className="font-semibold text-[#EFECE6]"
              >
                02 // SQLITE MEMORY GRAPH
              </h2>
              <span className="text-[#A6B0B9]">
                NODES: {String(state.memoryNodes.length).padStart(2, "0")} |{" "}
                {formatCount(state.tokenBudget.used)} /{" "}
                {formatCount(state.tokenBudget.limit)} TOK
              </span>
            </div>

            <div className="p-5">
              {state.memoryNodes.length === 0 ? (
                <p className="border border-[#262C33] bg-[#14191E] px-3 py-4 font-mono text-[11px] text-[#7C8792]">
                  No memory nodes captured yet. Nodes appear as Mira extracts
                  people, places, promises, contradictions, and objects.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {state.memoryNodes.map((node) => {
                    const isSelected = node.id === selectedNode?.id;
                    return (
                      <button
                        key={node.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedNodeId(node.id)}
                        className={`min-w-0 border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#C85A32] ${
                          node.flagged
                            ? "border-[#C85A32]/60 border-l-[3px] border-l-[#C85A32] bg-[#1B1310]"
                            : isSelected
                              ? "border-[#EFECE6] bg-[#191E23]"
                              : "border-[#262C33] bg-[#14191E] hover:border-[#4A5560]"
                        }`}
                      >
                        <span className="block break-words font-display text-sm font-semibold text-[#EFECE6]">
                          {node.label}
                        </span>
                        <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.06em] text-[#A6B0B9]">
                          {node.flagged
                            ? `FLAGGED | CH. ${node.chapter}`
                            : `CONFIDENCE: ${node.confidence.toFixed(
                                2,
                              )} | CH. ${node.chapter}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedNode ? (
                <div className="mt-3.5 border border-[#262C33] bg-[#13171B] px-3.5 py-2.5 font-mono text-[11px]">
                  <div className="text-[#7C8792]">
                    VERBATIM RECALL ({selectedNode.kind.toUpperCase()} / CH.{" "}
                    {selectedNode.chapter}):
                  </div>
                  <p className="mt-1 break-words text-[#EFECE6]">
                    &ldquo;{selectedNode.verbatim}&rdquo;
                  </p>
                </div>
              ) : (
                <p className="mt-3.5 border border-[#262C33] bg-[#13171B] px-3.5 py-2.5 font-mono text-[11px] text-[#7C8792]">
                  Verbatim recall appears when a memory node is captured.
                </p>
              )}
            </div>
          </section>

          <section
            aria-labelledby="panel-trust-gates"
            className="flex flex-1 flex-col justify-between"
          >
            <div>
              <div className="border-b border-[#262C33] bg-[#13171B] px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#EFECE6]">
                <h2 id="panel-trust-gates">
                  03 // TRUST ENGINE &amp; SERVER GATES
                </h2>
              </div>

              <div className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.08em]">
                  <span className="text-[#A6B0B9]">ACCUMULATED TRUST</span>
                  <strong className="text-[#EFECE6]">
                    {clampedTrust} / 100
                  </strong>
                </div>

                <div
                  role="progressbar"
                  aria-label="Accumulated trust"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={clampedTrust}
                  className="relative mt-3 h-3 w-full bg-[#1C2228]"
                >
                  <div
                    style={{ width: `${clampedTrust}%` }}
                    className="h-full bg-[#EFECE6] transition-[width] duration-200 motion-reduce:transition-none"
                  />
                  <span
                    aria-hidden="true"
                    style={{ left: "40%" }}
                    className="absolute -top-1 bottom-[-4px] w-[1.5px] bg-[#7C8792]"
                  />
                  <span
                    aria-hidden="true"
                    style={{ left: "70%" }}
                    className="absolute -top-1 bottom-[-4px] w-[2px] bg-[#C85A32]"
                  />
                </div>
                <div className="relative mt-1.5 h-4 font-mono text-[10px] text-[#7C8792]">
                  <span
                    style={{ left: "40%" }}
                    className="absolute -translate-x-1/2"
                  >
                    40
                  </span>
                  <span
                    style={{ left: "70%" }}
                    className="absolute -translate-x-1/2 text-[#E8845E]"
                  >
                    70
                  </span>
                </div>

                {state.gates.length === 0 ? (
                  <p className="mt-4 border border-[#262C33] bg-[#13171B] px-3.5 py-2.5 font-mono text-[11px] text-[#7C8792]">
                    No transition gates configured.
                  </p>
                ) : (
                  <table className="mt-4 w-full table-fixed border border-[#262C33] bg-[#13171B] font-mono text-[11px]">
                    <caption className="sr-only">Transition gates</caption>
                    <thead className="sr-only">
                      <tr>
                        <th scope="col">Gate</th>
                        <th scope="col">Rule</th>
                        <th scope="col">Status</th>
                        <th scope="col" className="hidden sm:table-cell">
                          Value
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#262C33]">
                      {state.gates.map((gate) => (
                        <tr key={gate.id}>
                          <td className="w-[66px] py-2.5 pl-3.5 pr-1 align-middle text-[#7C8792]">
                            {gate.id}
                          </td>
                          <td className="py-2.5 pr-4 align-middle text-[#C8D1D9]">
                            <span className="block truncate">{gate.rule}</span>
                          </td>
                          <td className="w-[76px] px-2 py-2.5 align-middle">
                            <span
                              className={`whitespace-nowrap px-1.5 py-0.5 text-[10px] font-semibold ${gateBadgeClass(
                                gate.status,
                              )}`}
                            >
                              [{gate.status}]
                            </span>
                          </td>
                          <td className="hidden w-[88px] px-3.5 py-2.5 text-right align-middle text-[#7C8792] sm:table-cell">
                            {gate.value}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* COLUMN 3: LATENCY, PROJECTED BRANCH, RELAY STATUS */}
        <div className="flex flex-col divide-y divide-[#262C33] lg:col-span-3">
          <section aria-labelledby="panel-latency">
            <div className="border-b border-[#262C33] bg-[#13171B] px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#EFECE6]">
              <h2 id="panel-latency">04 // LATENCY TELEMETRY</h2>
            </div>

            <div className="p-5">
              <div
                className="flex h-24 items-end justify-between gap-[3px] border-b border-[#262C33] pb-2"
                role="img"
                aria-label={histogramLabel}
              >
                {histogram.map((value, index) => (
                  <span
                    key={index}
                    aria-hidden="true"
                    style={{
                      height: `${Math.min(
                        100,
                        Math.max(4, Math.round((value / 120) * 100)),
                      )}%`,
                    }}
                    className={`block w-[3px] rounded-none ${
                      index === histogramPeakIndex
                        ? "bg-[#C85A32]"
                        : "bg-[#EFECE6]"
                    }`}
                  />
                ))}
              </div>

              <dl className="mt-4 space-y-1.5 font-mono text-[11px]">
                <div className="flex justify-between gap-3">
                  <dt className="text-[#A6B0B9]">p50 TURN:</dt>
                  <dd className="text-[#EFECE6]">
                    {formatMs(state.latency.p50TurnMs)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#A6B0B9]">p95 TURN:</dt>
                  <dd className="font-semibold text-[#E8845E]">
                    {formatMs(state.latency.p95TurnMs)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#A6B0B9]">LLM TTFT:</dt>
                  <dd
                    title={metricTitle(state.latency.llmTtftMs)}
                    className={
                      state.latency.llmTtftMs === null
                        ? "text-[#7C8792]"
                        : "text-[#EFECE6]"
                    }
                  >
                    {formatMs(state.latency.llmTtftMs)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#A6B0B9]">TTS FIRST BYTE:</dt>
                  <dd
                    title={metricTitle(state.latency.ttsFirstByteMs)}
                    className={
                      state.latency.ttsFirstByteMs === null
                        ? "text-[#7C8792]"
                        : "text-[#EFECE6]"
                    }
                  >
                    {formatMs(state.latency.ttsFirstByteMs)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[#A6B0B9]">RELAY JITTER:</dt>
                  <dd
                    title={metricTitle(state.latency.relayJitterMs)}
                    className={
                      state.latency.relayJitterMs === null
                        ? "text-[#7C8792]"
                        : "text-[#EFECE6]"
                    }
                  >
                    {formatMs(state.latency.relayJitterMs)}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.06em] text-[#7C8792]">
                Unmeasured fields are shown as NOT MEASURED.
              </p>
            </div>
          </section>

          <section aria-labelledby="panel-branch">
            <div className="border-b border-[#262C33] bg-[#13171B] px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#EFECE6]">
              <h2 id="panel-branch">05 // CALL 05 PROJECTED BRANCH</h2>
            </div>

            <div className="space-y-2.5 p-5">
              {state.projectedBranches.length === 0 ? (
                <p className="border border-[#262C33] bg-[#14191E] px-3 py-3 font-mono text-[11px] text-[#7C8792]">
                  No projected ending branches yet.
                </p>
              ) : (
                state.projectedBranches.map((branch) => {
                  const isProjected = branch.status === "PROJECTED";
                  return (
                    <div
                      key={branch.id}
                      className={`border p-3 font-mono ${
                        isProjected
                          ? "border-[#C85A32]/60 border-l-[3px] border-l-[#C85A32] bg-[#1B1310]"
                          : "border-[#262C33] bg-[#14191E]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <strong
                          className={`min-w-0 break-words ${
                            isProjected
                              ? "text-[#EFECE6]"
                              : "text-[#A6B0B9]"
                          }`}
                        >
                          {branch.code}
                        </strong>
                        {isProjected && (
                          <span className="shrink-0 text-[9.5px] font-semibold text-[#E8845E]">
                            [PROJECTED]
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 break-words text-[10px] leading-[1.5] text-[#A6B0B9]">
                        {branch.rule}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section aria-labelledby="panel-relay" className="flex-1">
            <div className="border-b border-[#262C33] bg-[#13171B] px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#EFECE6]">
              <h2 id="panel-relay">06 // RELAY &amp; FAILOVER STATUS</h2>
            </div>

            <div className="p-5 font-mono text-[10.5px]">
              {state.relayStatus.length === 0 ? (
                <p className="border border-[#262C33] bg-[#14191E] px-3 py-3 text-[#7C8792]">
                  No relay status reported.
                </p>
              ) : (
                <table className="w-full table-fixed border border-[#262C33] bg-[#14191E]">
                  <caption className="sr-only">
                    Relay and failover status
                  </caption>
                  <thead className="sr-only">
                    <tr>
                      <th scope="col">Label</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#262C33]">
                    {state.relayStatus.map((item) => (
                      <tr key={item.label}>
                        <th
                          scope="row"
                          className="break-words px-3 py-2 text-left align-middle font-normal text-[#C8D1D9]"
                        >
                          {item.label}
                        </th>
                        <td className="w-[52px] px-3 py-2 text-right align-middle">
                          <span
                            aria-hidden="true"
                            className={`inline-block h-2 w-2 shrink-0 rounded-none ${
                              item.active ? "bg-[#C85A32]" : "bg-[#55616D]"
                            }`}
                          />
                          <span className="sr-only">
                            {item.active ? "Active" : "Inactive"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </div>
          </>
          )
        ) : (
          <section
            aria-labelledby="panel-judge-access"
            className="lg:col-span-12"
          >
            <div className="border-b border-[#262C33] bg-[#13171B] px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#EFECE6]">
              <h2 id="panel-judge-access">00 // JUDGE ACCESS</h2>
            </div>

            <div className="p-5">
              <JudgePstnUnlockPanel
                authorized={false}
                maskedNumber={maskedSessionKey}
                bearerTag={bearerTag}
                restrictionMessage={restrictionMessage}
                fallbackSessionKey={fallbackSessionKey ?? ""}
                judgeKeyInput={judgeKeyInput}
                onJudgeKeyChange={setJudgeKeyInput}
                onUnlock={handleUnlock}
                onLock={handleLock}
                onSwitchToBrowserSession={
                  fallbackSessionKey ? handleSwitchToBrowserSession : undefined
                }
                errorMessage={unlockError}
                isSubmitting={unlockPending}
              />

              <p className="mt-4 max-w-2xl font-mono text-[10px] leading-[1.6] text-[#7C8792]">
                The dashboard panels stay hidden until this session is
                authorized. Sample transcript, trust, memory nodes, and latency
                values are not shown for a locked session.
              </p>
            </div>
          </section>
        )}
        </div>

        {exportPreview && accessGranted && !sampleMode ? (
          <JsonDossierPreview
            data={exportPreview}
            onClose={clearExportPreview}
          />
        ) : null}
      </main>

      {/* BOTTOM PRIVACY AND EXPORT RAIL */}
      <footer className="border-t border-[#262C33] bg-[#0E1114]">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#7C8792] sm:px-6">
          <span className="min-w-0 break-words">{state.footer.left}</span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[#A6B0B9]">{state.footer.right}</span>
            {accessGranted && sessionKey && (
              <a
                href={`/ending?session=${encodeURIComponent(sessionKey)}`}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border border-[#36404A] bg-[#161B20] px-3 text-[11px] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
              >
                <span>Ending dossier</span>
              </a>
            )}
            <a
              href="/docs"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border border-[#36404A] bg-[#161B20] px-3 text-[11px] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
            >
              <span>System docs</span>
            </a>
            {accessGranted && sessionKey && (
              <a
                href={`/api/session/transcript?key=${encodeURIComponent(
                  sessionKey,
                )}`}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border border-[#36404A] bg-[#161B20] px-3 text-[11px] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
              >
                <FileText
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-[#A6B0B9]"
                  strokeWidth={1.75}
                />
                <span>Transcript (.txt)</span>
              </a>
            )}
            <button
              type="button"
              onClick={handlePreview}
              disabled={
                !accessGranted || sampleMode || pendingAction === "preview"
              }
              aria-busy={pendingAction === "preview"}
              title={
                accessGranted && !sampleMode
                  ? "Preview the exact JSON payload without downloading it."
                  : "A live, authorized session is required to preview JSON."
              }
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border border-[#36404A] bg-[#161B20] px-3 text-[11px] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Eye
                aria-hidden="true"
                className="h-3.5 w-3.5 text-[#A6B0B9]"
                strokeWidth={1.75}
              />
              <span>Preview JSON</span>
            </button>
            <button
              type="button"
              onClick={handleExport}
              disabled={!accessGranted || pendingAction === "export"}
              aria-busy={pendingAction === "export"}
              title={
                accessGranted
                  ? "Download the session payload and transcript as JSON."
                  : "Unlock this session before exporting."
              }
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border border-[#36404A] bg-[#161B20] px-3 text-[11px] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download
                aria-hidden="true"
                className="h-3.5 w-3.5 text-[#A6B0B9]"
                strokeWidth={1.75}
              />
              <span>Export JSON</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default JudgeDashboardPage;

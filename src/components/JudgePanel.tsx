"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CHAPTERS,
  CHAPTER_TITLES,
  type ChapterNumber,
  type GateStatusValue,
  type JudgeSeedVariant,
  type JudgeSessionPayload,
} from "@/lib/types";

const SESSION_STORAGE_KEY = "obo.sessionKey";

const BUTTON_CLASS =
  "inline-flex min-h-[34px] items-center justify-center border border-obo-hairline-control bg-obo-surface-4 px-3 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-[#EFECE6] transition-colors hover:border-[#55616D] hover:bg-obo-surface-7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] disabled:cursor-not-allowed disabled:opacity-40";

function ensureSessionKey(): string {
  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && existing.startsWith("client:web_")) {
      return existing;
    }
    const uuid =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
    const next = `client:web_${uuid}`;
    window.localStorage.setItem(SESSION_STORAGE_KEY, next);
    return next;
  } catch {
    return `client:web_${Date.now().toString(16)}`;
  }
}

function gateMarker(status: GateStatusValue): string {
  switch (status) {
    case "passed":
      return "PASS";
    case "failed":
      return "FAIL";
    case "pending":
      return "PEND";
    default:
      return "WAIT";
  }
}

function gateTone(status: GateStatusValue): string {
  switch (status) {
    case "passed":
      return "text-[#E8845E]";
    case "failed":
      return "text-[#E8845E]";
    case "pending":
      return "text-[#A6B0B9]";
    default:
      return "text-[#7C8792]";
  }
}

function clockOf(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "--:--:--"
    : parsed.toISOString().slice(11, 19);
}

function shortValue(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? `${Math.round(value)} ms`
    : "-- ms";
}

export default function JudgePanel() {
  const [sessionKey, setSessionKey] = useState<string | null>(null);
  const [data, setData] = useState<JudgeSessionPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setSessionKey(ensureSessionKey());
  }, []);

  const load = useCallback(async (): Promise<JudgeSessionPayload | null> => {
    if (!sessionKey) {
      return null;
    }
    const response = await fetch(
      `/api/judge/session?key=${encodeURIComponent(sessionKey)}`,
      { cache: "no-store" },
    );
    const payload = (await response.json().catch(() => null)) as
      | JudgeSessionPayload
      | { error?: string }
      | null;

    if (!response.ok) {
      throw new Error(
        payload && "error" in payload && payload.error
          ? payload.error
          : `Session load failed (${response.status}).`,
      );
    }
    return payload as JudgeSessionPayload;
  }, [sessionKey]);

  useEffect(() => {
    if (!sessionKey) {
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const tick = async () => {
      try {
        const payload = await load();
        if (!cancelled && payload) {
          setData(payload);
          setError(null);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "Session load failed.");
        }
      }
    };

    void tick();
    timer = setInterval(() => {
      void tick();
    }, 2000);

    return () => {
      cancelled = true;
      if (timer) {
        clearInterval(timer);
      }
    };
  }, [load, sessionKey]);

  const seed = async (chapter: ChapterNumber, variant: JudgeSeedVariant) => {
    if (!sessionKey) {
      return;
    }
    setBusy(`seed-${chapter}-${variant}`);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/judge/seed", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionKey, chapter, variant }),
      });
      const payload = (await response.json().catch(() => null)) as
        | JudgeSessionPayload
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(
          payload && "error" in payload && payload.error
            ? payload.error
            : `Seed failed (${response.status}).`,
        );
      }
      setData(payload as JudgeSessionPayload);
      setNotice(
        `Seeded Call ${chapter} with the ${variant.replaceAll("_", " ")} preset.`,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Seed failed.");
    } finally {
      setBusy(null);
    }
  };

  const resetMemory = async () => {
    if (!sessionKey) {
      return;
    }
    setBusy("reset");
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/session/reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionKey }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!response.ok) {
        throw new Error(
          payload && payload.error
            ? payload.error
            : `Reset failed (${response.status}).`,
        );
      }
      const fresh = await load();
      if (fresh) {
        setData(fresh);
      }
      setNotice("Memory reset. The session restarted at Call 01.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Reset failed.");
    } finally {
      setBusy(null);
    }
  };

  const exportTranscript = async () => {
    if (!sessionKey) {
      return;
    }
    setBusy("export");
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(
        `/api/session/transcript?key=${encodeURIComponent(sessionKey)}`,
        { cache: "no-store" },
      );
      if (!response.ok) {
        throw new Error(`Transcript fetch failed (${response.status}).`);
      }

      const text = await response.text();
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `off-by-one-transcript-${sessionKey.replace(
        /[^a-z0-9]+/gi,
        "-",
      )}.txt`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("Exported the session transcript as text.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Transcript export failed.",
      );
    } finally {
      setBusy(null);
    }
  };

  const triggerCallback = async () => {
    if (!sessionKey) {
      return;
    }
    setBusy("callback");
    setError(null);
    setNotice(null);

    try {
      const headers: Record<string, string> = {
        "content-type": "application/json",
      };
      if (pin.trim()) {
        headers["x-judge-pin"] = pin.trim();
      }
      // Judge callback mode applies the 60-second limit instead of the
      // public 1-hour callback window.
      headers["x-judge-mode"] = "1";

      const response = await fetch("/api/judge/callback", {
        method: "POST",
        headers,
        body: JSON.stringify({ sessionKey }),
      });

      if (response.status === 501) {
        setNotice(
          "Callback unavailable: Twilio is not configured (501). No call was placed.",
        );
        return;
      }

      const payload = (await response.json().catch(() => null)) as
        | { scheduledInSeconds?: number; error?: string }
        | null;
      if (!response.ok) {
        throw new Error(
          payload && payload.error
            ? payload.error
            : `Callback failed (${response.status}).`,
        );
      }

      setNotice(
        `Callback scheduled in ${
          payload?.scheduledInSeconds ?? 5
        } seconds to ${sessionKey}.`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Callback could not be triggered.",
      );
    } finally {
      setBusy(null);
    }
  };

  const session = data?.session;
  const latency = data?.latency;
  const events = data?.events ?? [];
  const gates = data?.gates ?? [];
  const nodeCount = data?.nodes.length ?? 0;

  return (
    <section aria-label="Judge panel" className="bg-obo-surface-1 font-mono">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262C33] px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-block h-2 w-2 bg-[#C85A32]" aria-hidden="true" />
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#EFECE6]">
            Judge Panel
          </h2>
          <span className="border border-[#262C33] px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-[#7C8792]">
            {data ? "DB SNAPSHOT" : "SAMPLE"}
          </span>
        </div>
        <p className="max-w-full truncate text-[10px] tracking-[0.04em] text-[#7C8792]">
          {sessionKey ?? "client:web_pending"}
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="border-b border-[#C85A32]/60 bg-obo-surface-danger px-4 py-2 text-[11px] leading-relaxed text-[#E8845E] sm:px-6"
        >
          {error}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          aria-live="polite"
          className="border-b border-[#262C33] bg-obo-surface-notice px-4 py-2 text-[11px] leading-relaxed text-[#A6B0B9] sm:px-6"
        >
          {notice}
        </p>
      ) : null}

      <div className="grid grid-cols-2 border-b border-[#262C33] sm:grid-cols-4">
        <div className="border-r border-b border-[#262C33] px-4 py-3 sm:border-b-0">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#7C8792]">Chapter</p>
          <p className="mt-1 text-sm text-[#EFECE6]">
            {session
              ? `${String(session.chapter).padStart(2, "0")} / ${CHAPTER_TITLES[
                  session.chapter
                ].toUpperCase()}`
              : "--"}
          </p>
        </div>
        <div className="border-b border-[#262C33] px-4 py-3 sm:border-b-0 sm:border-r">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#7C8792]">Trust</p>
          <p className="mt-1 text-sm text-[#EFECE6]">
            {session ? `${session.trust}/100` : "--"}
          </p>
        </div>
        <div className="border-r border-[#262C33] px-4 py-3">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#7C8792]">
            Memory nodes
          </p>
          <p className="mt-1 text-sm text-[#EFECE6]">
            {data ? String(nodeCount).padStart(2, "0") : "--"}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[10px] uppercase tracking-[0.12em] text-[#7C8792]">Ending</p>
          <p className="mt-1 text-sm text-[#EFECE6]">
            {session?.endingBranch ? session.endingBranch.replaceAll("_", " ") : "--"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 lg:border-r lg:border-[#262C33]">
          <div className="border-b border-[#262C33] px-4 py-3 sm:px-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#EFECE6]">
                Deterministic gates
              </h3>
              <span className="text-[10px] uppercase tracking-[0.1em] text-[#7C8792]">
                {gates.filter((gate) => gate.status === "passed").length}/5 passed
              </span>
            </div>
            <ul className="mt-2 divide-y divide-obo-hairline-soft border-t border-obo-hairline-soft">
              {gates.length === 0 ? (
                <li className="py-2 text-[11px] text-[#7C8792]">
                  AWAITING SESSION DATA
                </li>
              ) : (
                gates.map((gate) => (
                  <li
                    key={gate.id}
                    className="grid grid-cols-[52px_1fr] items-baseline gap-2 py-2 text-[11px]"
                  >
                    <span className={`uppercase tracking-[0.08em] ${gateTone(gate.status)}`}>
                      {gateMarker(gate.status)}
                    </span>
                    <span className="min-w-0">
                      <span className="text-[#EFECE6]">{gate.label}</span>
                      <span className="ml-2 text-[#7C8792]">{gate.rule}</span>
                      <span className="block text-[10px] text-obo-text-muted">
                        {gate.detail}
                      </span>
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>

          <div className="border-b border-[#262C33] px-4 py-3 sm:px-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#EFECE6]">
                Event stream
              </h3>
              <span className="text-[10px] uppercase tracking-[0.1em] text-[#7C8792]">
                latest {Math.min(events.length, 10)}
              </span>
            </div>
            <ol
              role="log"
              aria-live="polite"
              aria-relevant="additions"
              aria-label="Judge event stream"
              className="obo-scroll mt-2 max-h-[220px] overflow-y-auto border-t border-obo-hairline-soft"
            >
              {events.length === 0 ? (
                <li className="py-2 text-[11px] text-[#7C8792]">NO EVENTS RECORDED</li>
              ) : (
                events.slice(0, 10).map((event) => (
                  <li
                    key={event.id}
                    className="grid grid-cols-[58px_1fr] gap-2 border-b border-obo-hairline-soft py-1.5 text-[11px] leading-snug last:border-b-0"
                  >
                    <span className="text-[#7C8792]">{clockOf(event.createdAt)}</span>
                    <span className="min-w-0">
                      <span className="uppercase tracking-[0.06em] text-[#E8845E]">
                        {event.type}
                      </span>
                      <span className="ml-2 text-[#A6B0B9]">{event.detail}</span>
                    </span>
                  </li>
                ))
              )}
            </ol>
          </div>

          <div className="px-4 py-3 sm:px-6">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#EFECE6]">
              Active config
            </h3>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] sm:grid-cols-4">
              <div>
                <dt className="text-[10px] uppercase tracking-[0.08em] text-[#7C8792]">
                  Interrupt
                </dt>
                <dd className="text-[#EFECE6]">
                  {session?.activeConfig.interruptSensitivity ?? "--"}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.08em] text-[#7C8792]">TTS</dt>
                <dd className="text-[#EFECE6]">
                  {session?.activeConfig.ttsProvider ?? "--"}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.08em] text-[#7C8792]">LLM</dt>
                <dd className="text-[#EFECE6]">
                  {session?.activeConfig.llmProvider ?? "--"}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.08em] text-[#7C8792]">
                  Max sentences
                </dt>
                <dd className="text-[#EFECE6]">
                  {session?.activeConfig.maxSentences ?? "--"}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="border-b border-[#262C33] px-4 py-3 sm:px-6">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#EFECE6]">
              Latency window
            </h3>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <div className="border border-[#262C33] px-2 py-2">
                <p className="text-[10px] uppercase tracking-[0.08em] text-[#7C8792]">p50</p>
                <p className="mt-1 text-sm text-[#EFECE6]">
                  {latency && latency.count > 0 ? shortValue(latency.p50) : "-- ms"}
                </p>
              </div>
              <div className="border border-[#262C33] px-2 py-2">
                <p className="text-[10px] uppercase tracking-[0.08em] text-[#7C8792]">p95</p>
                <p className="mt-1 text-sm text-[#EFECE6]">
                  {latency && latency.count > 0 ? shortValue(latency.p95) : "-- ms"}
                </p>
              </div>
              <div className="border border-[#262C33] px-2 py-2">
                <p className="text-[10px] uppercase tracking-[0.08em] text-[#7C8792]">
                  Samples
                </p>
                <p className="mt-1 text-sm text-[#EFECE6]">
                  {latency ? latency.count : "--"}
                </p>
              </div>
            </div>
            <p className="mt-2 text-[10px] uppercase tracking-[0.08em] text-obo-text-muted">
              {latency && latency.count > 0
                ? `WINDOW ${latency.window} | ${latency.lastUpdatedAt ?? "no timestamp"}`
                : "SAMPLE: no latency samples in this process yet"}
            </p>
          </div>

          <div className="border-b border-[#262C33] px-4 py-3 sm:px-6">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#EFECE6]">
              Chapter jump
            </h3>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {CHAPTERS.map((chapter) => (
                <button
                  key={chapter}
                  type="button"
                  onClick={() => void seed(chapter, "default")}
                  disabled={busy !== null}
                  aria-label={`Seed Call ${chapter} ${CHAPTER_TITLES[chapter]}`}
                  className={`${BUTTON_CLASS} ${
                    session?.chapter === chapter
                      ? "border-[#C85A32] text-[#E8845E]"
                      : ""
                  }`}
                >
                  {String(chapter).padStart(2, "0")}
                </button>
              ))}
            </div>

            <p className="mt-3 text-[10px] uppercase tracking-[0.1em] text-[#7C8792]">
              Call 5 presets
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => void seed(5, "high_trust")}
                disabled={busy !== null}
                className={BUTTON_CLASS}
              >
                High Trust
              </button>
              <button
                type="button"
                onClick={() => void seed(5, "low_trust")}
                disabled={busy !== null}
                className={BUTTON_CLASS}
              >
                Low Trust
              </button>
            </div>
          </div>

          <div className="border-b border-[#262C33] px-4 py-3 sm:px-6">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#EFECE6]">
              Callback
            </h3>
            <div className="mt-2 flex flex-col gap-2">
              <label
                htmlFor="judge-pin"
                className="text-[10px] uppercase tracking-[0.1em] text-[#7C8792]"
              >
                Judge pin (optional when unset)
              </label>
              <input
                id="judge-pin"
                type="password"
                autoComplete="off"
                value={pin}
                onChange={(event) => setPin(event.target.value)}
                placeholder="x-judge-pin"
                className="min-h-[34px] border border-[#262C33] bg-[#111417] px-2 text-[11px] text-[#EFECE6] placeholder:text-obo-text-muted focus:border-[#C85A32] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8845E]"
              />
              <button
                type="button"
                onClick={() => void triggerCallback()}
                disabled={busy !== null}
                className={`${BUTTON_CLASS} w-full`}
              >
                Trigger Callback (5s)
              </button>
              <p className="text-[10px] leading-relaxed text-obo-text-muted">
                Places a real Twilio call to this browser session. Returns 501 when
                Twilio is not configured.
              </p>
            </div>
          </div>

          <div className="px-4 py-3 sm:px-6">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#EFECE6]">
              Session actions
            </h3>
            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void resetMemory()}
                disabled={busy !== null}
                className={BUTTON_CLASS}
              >
                {busy === "reset" ? "Resetting" : "Reset Memory"}
              </button>
              <button
                type="button"
                onClick={() => void exportTranscript()}
                disabled={busy !== null}
                className={BUTTON_CLASS}
              >
                {busy === "export" ? "Exporting" : "Export Transcript (.txt)"}
              </button>
            </div>

            <div className="mt-3 border border-dashed border-[#262C33] px-3 py-2">
              <button
                type="button"
                disabled
                title="Requires live relay"
                className={`${BUTTON_CLASS} w-full`}
              >
                Simulate WS Drop
              </button>
              <p className="mt-1.5 text-[10px] uppercase tracking-[0.08em] text-obo-text-muted">
                Requires live relay
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

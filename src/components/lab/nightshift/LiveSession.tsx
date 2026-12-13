"use client";

import { useEffect, useState } from "react";
import { StatusSquare } from "./ConsolePrimitives";

interface TraceLine {
  at: string;
  speaker: "OPERATOR" | "MIRA" | "CALLER" | "SYSTEM";
  text: string;
}

const SAMPLE_TRACE: readonly TraceLine[] = [
  {
    at: "00:00:01",
    speaker: "OPERATOR",
    text: "This call is an AI voice experience. Audio is not stored.",
  },
  {
    at: "00:00:04",
    speaker: "MIRA",
    text: "Wait. You are not Martin from the probate office, are you?",
  },
  {
    at: "00:00:09",
    speaker: "CALLER",
    text: "No. Wrong number. Sorry.",
  },
  {
    at: "00:00:14",
    speaker: "MIRA",
    text: "Then why did you not hang up?",
  },
  {
    at: "00:00:19",
    speaker: "SYSTEM",
    text: "gate 01 pending: caller_name != null",
  },
];

const SPEAKER_CLASS: Record<TraceLine["speaker"], string> = {
  OPERATOR: "text-[#D6D1C7]",
  MIRA: "text-[#E8845E]",
  CALLER: "text-[#B8C1CA]",
  SYSTEM: "text-[#7C8792]",
};

const PARAMS = [
  { label: "Call cap", value: "06:00" },
  { label: "Silence prompt", value: "8 sec" },
  { label: "Fast path", value: "Streamed LLM" },
  { label: "Extraction", value: "Async sidecar" },
  { label: "Memory", value: "SQLite WAL" },
  { label: "Audio stored", value: "No" },
  { label: "Text TTL", value: "30 days" },
  { label: "Accounts", value: "None" },
] as const;

/**
 * Sample transcript player. It steps through the five lines once, and shows
 * them all at once when reduced motion is requested. Nothing here comes from
 * a live session, so the panel is labeled SAMPLE TRACE in two places.
 */
export function LiveSession() {
  const [visibleCount, setVisibleCount] = useState<number>(1);
  const [runId, setRunId] = useState<number>(0);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timers: number[] = [];

    const clearTimers = () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers = [];
    };

    const showAll = () => {
      clearTimers();
      setVisibleCount(SAMPLE_TRACE.length);
    };

    const start = () => {
      clearTimers();
      setVisibleCount(1);
      for (let index = 1; index < SAMPLE_TRACE.length; index += 1) {
        timers.push(
          window.setTimeout(
            () => setVisibleCount(index + 1),
            900 + (index - 1) * 900,
          ),
        );
      }
    };

    const handleMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        showAll();
      } else {
        start();
      }
    };

    if (media.matches) {
      showAll();
    } else {
      start();
    }

    media.addEventListener("change", handleMotionChange);
    return () => {
      clearTimers();
      media.removeEventListener("change", handleMotionChange);
    };
  }, [runId]);

  return (
    <section
      id="session"
      aria-labelledby="session-heading"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto w-full max-w-[1440px] border-x border-[#262C33]">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262C33] px-5 py-6 sm:px-8 lg:px-10">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#A6B0B9]">
              02 // Live session // Call 01
            </p>
            <h2
              id="session-heading"
              className="mt-2 font-serif text-3xl leading-tight tracking-[-0.01em] text-[#EFECE6] sm:text-4xl"
            >
              The line is open.
            </h2>
          </div>
          <p className="max-w-[440px] font-display text-sm leading-relaxed text-[#A6B0B9]">
            A five-line sample of the Call 01 script, stepped for the board.
            Nothing on this page is a live transcript.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Transcript */}
          <div className="lg:col-span-8 lg:border-r lg:border-[#262C33]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262C33] bg-[#13171B] px-4 py-2.5">
              <div className="inline-flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#EFECE6]">
                <StatusSquare
                  tone="live"
                  className="motion-safe:animate-pulse"
                />
                <span>Transcript ticker</span>
              </div>
              <span className="border border-[#3C4650] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#E8845E]">
                Sample trace
              </span>
            </div>

            <ol
              role="log"
              aria-live="polite"
              aria-relevant="additions"
              aria-label="Sample Call 01 transcript"
              className="bg-[#111417]"
            >
              {SAMPLE_TRACE.slice(0, visibleCount).map((line) => (
                <li
                  key={line.at}
                  className="grid grid-cols-[64px_54px_1fr] gap-2 border-b border-[#262C33] px-4 py-2.5 font-mono text-[11px] leading-relaxed last:border-b-0 sm:grid-cols-[68px_62px_1fr] sm:px-5"
                >
                  <span className="text-[10px] tabular-nums text-[#7C8792] sm:text-[11px]">
                    [{line.at}]
                  </span>
                  <span
                    className={`text-[9.5px] uppercase tracking-[0.08em] ${SPEAKER_CLASS[line.speaker]}`}
                  >
                    {line.speaker}
                  </span>
                  <span className="min-w-0 text-[#EFECE6]">{line.text}</span>
                </li>
              ))}
            </ol>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262C33] bg-[#13171B] px-4 py-2.5">
              <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#7C8792]">
                Step{" "}
                <span className="tabular-nums text-[#EFECE6]">
                  {visibleCount}
                </span>{" "}
                / {SAMPLE_TRACE.length}
              </p>
              <button
                type="button"
                onClick={() => setRunId((current) => current + 1)}
                className="inline-flex min-h-[32px] items-center gap-2 border border-[#3C4650] bg-[#1B2228] px-3 font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:text-[#E8845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8845E]"
              >
                <span aria-hidden="true" className="text-[#E8845E]">
                  &gt;
                </span>
                Replay trace
              </button>
            </div>
          </div>

          {/* Session parameters */}
          <div className="border-t border-[#262C33] bg-[#13171B] lg:col-span-4 lg:border-t-0">
            <div className="border-b border-[#262C33] bg-[#1B2228] px-4 py-2.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#EFECE6]">
              Session parameters
            </div>
            <dl className="px-4">
              {PARAMS.map((param) => (
                <div
                  key={param.label}
                  className="flex items-baseline justify-between gap-3 border-b border-[#262C33] py-2.5 font-mono text-[10px] last:border-b-0"
                >
                  <dt className="uppercase tracking-[0.08em] text-[#7C8792]">
                    {param.label}
                  </dt>
                  <dd className="text-right text-[#EFECE6]">{param.value}</dd>
                </div>
              ))}
            </dl>
            <p className="px-4 py-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-[#7C8792]">
              Real pipeline constants. No audio is written to disk.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default LiveSession;

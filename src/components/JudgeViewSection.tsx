"use client";

import React, { useState } from "react";
import { ArrowRight, RotateCcw, Download } from "lucide-react";
import data from "@/content/offbyone-landing.en.json";

interface JudgeViewSectionProps {
  /** Wipes the current session. Rejects on failure so the panel can show an error state. */
  onResetMemory?: () => Promise<void> | void;
  /** Fetches the transcript text and triggers a .txt download. */
  onDownloadLog?: () => Promise<void> | void;
}

type Notice = { kind: "success" | "error"; message: string };

/**
 * Section 04: #judge-view (memory graph inspector, deterministic gates, latency and actions)
 * Built for Track 2 Twilio Voice AI Hackathon technical evaluation. The readout below
 * is labeled as sample data; live values are supplied by the immersive Judge panel.
 */
export function JudgeViewSection({ onResetMemory, onDownloadLog }: JudgeViewSectionProps) {
  const section = data.judgeView;
  const session = section.sampleSession;
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const handleReset = async () => {
    if (!onResetMemory) {
      setNotice({
        kind: "error",
        message: "Reset is unavailable in this preview. Open the live Judge panel to reset.",
      });
      return;
    }

    setIsResetting(true);
    setNotice(null);

    try {
      await onResetMemory();
      setNotice({ kind: "success", message: "Session state cleared. Ready for Call 01." });
    } catch {
      setNotice({
        kind: "error",
        message: "Reset failed. The session API did not confirm the wipe. Try again.",
      });
    } finally {
      setIsResetting(false);
    }
  };

  const handleDownload = async () => {
    if (!onDownloadLog) return;

    setIsDownloading(true);
    setNotice(null);

    try {
      await onDownloadLog();
    } catch {
      setNotice({
        kind: "error",
        message: "Transcript export failed. Make sure a session is active, then try again.",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <section
      id="judge-view"
      aria-labelledby="judge-view-heading"
      className="border-t border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto max-w-[1360px] border-x border-[#262C33]">
        {/* Header */}
        <div className="border-b border-[#262C33] px-6 py-12 sm:px-10 lg:px-12 lg:py-16">
          <div className="flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#A6B0B9]">
            <span className="inline-block h-2 w-2 rounded-none bg-[#C85A32]" aria-hidden="true" />
            <span>{section.eyebrow}</span>
          </div>

          <h2
            id="judge-view-heading"
            className="mt-5 font-serif text-4xl font-normal leading-[1.06] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl lg:text-[58px]"
          >
            <span className="block">{section.headlineLine1}</span>
            <span className="block">
              {section.headlineLine2Prefix}
              <em className="italic text-[#C85A32]">{section.headlineLine2Italic}</em>
            </span>
          </h2>

          <p className="mt-4 max-w-[660px] font-display text-[15px] leading-[1.65] text-[#A6B0B9] sm:text-base">
            {section.subheadline}
          </p>
        </div>

        {/* 3-column technical proof inspector */}
        <div className="grid grid-cols-1 gap-px bg-[#262C33] lg:grid-cols-3">
          {/* Column 1: memory graph inspector */}
          <div className="flex flex-col justify-between bg-[#111417]">
            <div>
              <div className="border-b border-[#262C33] bg-[#13171B] px-6 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#EFECE6]">
                MEMORY GRAPH INSPECTOR
              </div>

              <div className="p-6">
                <div className="mb-4 flex items-center justify-between gap-2 font-mono text-[11px] text-[#A6B0B9]">
                  <span>
                    SESSION: <code className="text-[#EFECE6]">{session.sessionId}</code>
                  </span>
                  <span className="shrink-0 border border-[#36404A] px-1.5 py-0.5 text-[10px] uppercase tracking-[0.08em] text-[#E8845E]">
                    {session.sampleLabel}
                  </span>
                </div>

                <div className="overflow-hidden border border-[#262C33] bg-[#13171B]">
                  <img
                    src="/assets/svg/diagram-03-memory-graph.svg"
                    alt="Sample SQLite memory graph showing person, fact, cardboard box object, contradiction, and kitchen landline nodes"
                    className="block h-auto w-full"
                  />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 font-mono text-[11px]">
                  <div className="border border-[#262C33] bg-obo-surface-4 p-2.5 text-[#A6B0B9]">
                    NODES: <strong className="text-[#EFECE6]">{session.nodesCount}</strong>
                  </div>
                  <div className="border border-[#262C33] bg-obo-surface-4 p-2.5 text-[#A6B0B9]">
                    ISOLATION: <strong className="text-[#EFECE6]">{session.isolation}</strong>
                  </div>
                  <div className="border border-[#262C33] bg-obo-surface-4 p-2.5 text-[#A6B0B9]">
                    TRUST: <strong className="text-[#EFECE6]">{session.trust}</strong>
                  </div>
                  <div className="border border-[#262C33] bg-obo-surface-4 p-2.5 text-[#A6B0B9]">
                    CHAPTER: <strong className="text-[#EFECE6]">{session.chapter}</strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-[#262C33] px-6 py-3 font-mono text-[10px] uppercase tracking-[0.1em] text-[#7C8792]">
              SQLITE (WAL) MEMORY PERSISTENCE // ZERO CROSS-JUDGE LEAKS
            </div>
          </div>

          {/* Column 2: state machine and event sample */}
          <div className="flex flex-col justify-between bg-[#111417]">
            <div>
              <div className="border-b border-[#262C33] bg-[#13171B] px-6 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#EFECE6]">
                STATE MACHINE &amp; TRANSITION GATES
              </div>

              <div className="p-6">
                <div className="space-y-2">
                  {session.gates.map((gate) => (
                    <div
                      key={gate.id}
                      className="flex items-center justify-between gap-2 border border-[#262C33] bg-obo-surface-4 px-3 py-2 font-mono text-[11px]"
                    >
                      <span className="truncate text-obo-text-link">
                        <span className="text-[#A6B0B9]">{gate.id}:</span> {gate.rule}
                      </span>
                      <span
                        className={`shrink-0 px-1.5 py-0.5 text-[10px] font-semibold ${
                          gate.status === "PASSED"
                            ? "border-l-2 border-[#C85A32] bg-[#C85A32]/15 text-[#EFECE6]"
                            : "bg-obo-surface-8 text-[#A6B0B9]"
                        }`}
                      >
                        [{gate.status}]
                      </span>
                    </div>
                  ))}
                </div>

                {/* Event sample box */}
                <div className="mt-5 border border-[#262C33] bg-obo-surface-0 p-3.5 font-mono text-[11px] leading-[1.7] text-[#A6B0B9]">
                  {session.events.map((line) => (
                    <div key={line} className="truncate">
                      {line}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-[#262C33] px-6 py-3 font-mono text-[10px] uppercase tracking-[0.1em] text-[#7C8792]">
              TWILIO CONVERSATION RELAY EVENT STREAM // SAMPLE ONLY
            </div>
          </div>

          {/* Column 3: latency telemetry and judge actions */}
          <div className="flex flex-col justify-between bg-[#111417]">
            <div>
              <div className="flex items-center justify-between gap-2 border-b border-[#262C33] bg-[#13171B] px-6 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">
                <span className="text-[#EFECE6]">SYSTEM LATENCY &amp; JUDGE ACTIONS</span>
                <span className="shrink-0 text-[9.5px] font-normal tracking-[0.08em] text-[#E8845E]">
                  {session.sampleLabel}
                </span>
              </div>

              <div className="p-6">
                <div className="divide-y divide-[#262C33] border border-[#262C33] bg-obo-surface-4">
                  {session.metrics.map((m) => (
                    <div
                      key={m.label}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 font-mono text-[11px]"
                    >
                      <span className="text-[#A6B0B9]">{m.label}</span>
                      <strong className="shrink-0 text-[#EFECE6]">{m.value}</strong>
                    </div>
                  ))}
                </div>

                <div className="mt-6 space-y-2.5">
                  <a
                    href={section.actions.primaryHref}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[2px] bg-obo-terracotta-aa px-4 text-sm font-semibold text-white transition-colors hover:bg-obo-terracotta-soft hover:text-obo-obsidian focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EFECE6]"
                  >
                    <span>{section.actions.primaryLabel}</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </a>

                  <button
                    type="button"
                    onClick={handleReset}
                    disabled={isResetting}
                    aria-busy={isResetting}
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[2px] border border-[#36404A] bg-[#161B20] px-4 font-mono text-xs text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-[#C85A32] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <RotateCcw
                      className="h-3.5 w-3.5 text-[#A6B0B9]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{isResetting ? "Resetting..." : section.actions.resetLabel}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownload}
                    disabled={!onDownloadLog || isDownloading}
                    aria-busy={isDownloading}
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[2px] border border-[#262C33] bg-transparent px-4 font-mono text-xs text-[#A6B0B9] transition-colors hover:border-obo-hairline-hover hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-[#C85A32] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>{section.actions.downloadLabel}</span>
                  </button>

                  <div aria-live="polite">
                    {notice && (
                      <p
                        role="status"
                        className={`border-l-2 px-3 py-2 font-mono text-[11px] ${
                          notice.kind === "error"
                            ? "border-[#E8845E] bg-[#E8845E]/15 text-[#EFECE6]"
                            : "border-[#C85A32] bg-[#C85A32]/15 text-[#EFECE6]"
                        }`}
                      >
                        {notice.message}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-[#262C33] px-6 py-3 font-mono text-[10px] uppercase tracking-[0.1em] text-[#7C8792]">
              TRACK 2: THE VOICE-FIRST NPC // TWILIO VOICE AI HACKATHON
            </div>
          </div>
        </div>

        {/* Bottom verification strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#262C33] bg-[#13171B] px-6 py-4 font-mono text-[11px] uppercase tracking-[0.08em] text-[#A6B0B9] sm:px-10 lg:px-12">
          <span>{section.footerLeft}</span>
          <span className="text-[#EFECE6]">{section.footerRight}</span>
        </div>
      </div>
    </section>
  );
}

export default JudgeViewSection;

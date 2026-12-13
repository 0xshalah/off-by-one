"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  RefreshCw,
  Send,
} from "lucide-react";
import { OffByOneLogo } from "@/components/OffByOneLogo";
import { RateLimitBanner } from "@/components/security/RateLimitBanner";
import {
  MIN_VISIBLE_SCALE,
  barScale,
  smoothMeterLevel,
  toMeterUnit,
} from "@/lib/signal-level";
import type {
  CallStageViewProps,
  CallStageVolumesRef,
} from "./call-stage.types";
import { CALL_STAGE_COPY } from "./call-stage.copy";
import { TranscriptFeed } from "./TranscriptFeed";

const COPY = CALL_STAGE_COPY;

const MIRA_BARS = [
  14, 24, 38, 20, 52, 34, 46, 18, 30, 14, 12, 18, 28, 44, 58, 36, 48, 26, 38,
  18, 24, 36, 20, 14, 22, 34, 48, 28, 40, 22, 34, 18, 26, 42, 30, 20,
];

const CALLER_BARS = [
  10, 12, 16, 10, 20, 32, 22, 38, 24, 16, 12, 22, 34, 20, 14, 12, 18, 26, 14,
  10, 12, 20, 36, 48, 30, 42, 24, 16, 12, 20, 28, 16, 22, 32, 18, 12,
];

const ROW_CLASS = "flex items-start justify-between gap-3";
const TERM_CLASS = "shrink-0 text-[#7C8792]";
const VALUE_CLASS = "min-w-0 break-words text-right text-[#EFECE6]";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function padChapter(chapter: number): string {
  return String(chapter).padStart(2, "0");
}

function StageImage({
  timerLabel,
  dimmed = false,
}: {
  timerLabel: string;
  dimmed?: boolean;
}): React.ReactElement {
  return (
    <div className="relative mt-5 aspect-[16/9] w-full overflow-hidden border border-[#262C33] bg-[#0B0E11]">
      <img
        src="/assets/images/kitchen-landline-hero.webp"
        alt={COPY.meta.imageAlt}
        width={2336}
        height={1752}
        className={`h-full w-full object-cover ${dimmed ? "opacity-70" : ""}`}
      />
      <div className="absolute bottom-2.5 left-2.5 inline-flex max-w-[calc(100%_-_1.25rem)] items-center gap-2 border border-[#2E363E] bg-[#111417] px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-[#EFECE6] sm:bottom-3 sm:left-3 sm:text-[10px]">
        <span
          aria-hidden="true"
          className="inline-block h-2 w-2 shrink-0 bg-[#C85A32]"
        />
        <span className="min-w-0 truncate">{timerLabel}</span>
      </div>
    </div>
  );
}

function SignalMeter({
  volumeRef,
  volumesLive,
  muted,
}: {
  volumeRef: CallStageVolumesRef;
  volumesLive: boolean;
  muted: boolean;
}): React.ReactElement {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const miraLevelRef = useRef(0);
  const callerLevelRef = useRef(0);
  const [frozen, setFrozen] = useState(false);
  const live = volumesLive;

  // One frame loop while live. It reads the ref and writes CSS vars directly,
  // so audio events never reach React state or the render path.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    if (!live) {
      // Availability ended: clear the vars so no bar can hold a stale level.
      miraLevelRef.current = 0;
      callerLevelRef.current = 0;
      root.style.setProperty("--lvl-mira", "0");
      root.style.setProperty("--lvl-caller", "0");
      return;
    }

    if (frozen) return;

    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const minGapMs = reduceMotion ? 250 : 0;

    let frame = 0;
    let lastWrite = 0;

    const tick = (now: number): void => {
      frame = window.requestAnimationFrame(tick);
      if (minGapMs > 0 && now - lastWrite < minGapMs) return;
      lastWrite = now;

      const current = volumeRef.current;
      const miraTarget = current ? toMeterUnit(current.mira) : 0;
      const callerTarget =
        current && !muted ? toMeterUnit(current.caller) : 0;

      miraLevelRef.current = smoothMeterLevel(
        miraLevelRef.current,
        miraTarget,
      );
      callerLevelRef.current = smoothMeterLevel(
        callerLevelRef.current,
        callerTarget,
      );

      root.style.setProperty("--lvl-mira", miraLevelRef.current.toFixed(4));
      root.style.setProperty(
        "--lvl-caller",
        callerLevelRef.current.toFixed(4),
      );
    };

    frame = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [live, frozen, muted, volumeRef]);

  const statusText = !live
    ? "Signal meter unavailable."
    : frozen
      ? "Signal meter frozen."
      : muted
        ? "Live signal meter. Caller muted."
        : "Live signal meter active.";

  const renderBars = (
    base: readonly number[],
    tone: string,
    decorative: boolean,
    variable: "--lvl-mira" | "--lvl-caller",
  ): React.ReactElement => (
    <div
      aria-hidden="true"
      className="flex h-10 items-end justify-between gap-[3px]"
    >
      {base.map((bar, index) => {
        if (decorative) {
          const height = Math.round(barScale(bar, 1) * 100);
          return (
            <span
              key={index}
              style={{ height: `${height}%` }}
              className={`block w-[2.5px] ${tone}`}
            />
          );
        }

        // The base shape is static; only the inherited CSS var changes per
        // frame. scaleY keeps the bars out of the layout path.
        const scaleAtFull = barScale(bar, 1);
        return (
          <span
            key={index}
            style={{
              transform: `scaleY(max(calc(var(${variable}, 0) * ${scaleAtFull.toFixed(
                4,
              )}), ${MIN_VISIBLE_SCALE}))`,
              transformOrigin: "bottom",
            }}
            className={`block h-full w-[2.5px] ${tone}`}
          />
        );
      })}
    </div>
  );

  return (
    <div
      ref={rootRef}
      className="mt-4 border border-[#262C33] bg-[#13171B] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.1em]">
        <span className={live ? "text-[#E8845E]" : "text-[#A6B0B9]"}>
          {live ? COPY.active.miraLabel : COPY.active.signal}
        </span>
        <span className={live ? "text-[#A6B0B9]" : "text-[#7C8792]"}>
          {live
            ? muted
              ? COPY.active.callerMuted
              : COPY.active.callerLabel
            : COPY.active.liveAmplitude}
        </span>
      </div>

      <p role="status" className="sr-only">
        {statusText}
      </p>

      <div className="mt-3 space-y-2">
        {renderBars(MIRA_BARS, "bg-[#C85A32]", !live, "--lvl-mira")}
        {renderBars(
          CALLER_BARS,
          muted ? "bg-[#3C4650]" : "bg-[#EFECE6]",
          !live,
          "--lvl-caller",
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.08em] text-[#7C8792]">
        <span className="min-w-0 break-words">{COPY.active.bargeIn}</span>
        <span className="inline-flex shrink-0 items-center gap-2">
          {live ? (
            <button
              type="button"
              aria-pressed={frozen}
              onClick={() => setFrozen((value) => !value)}
              className="inline-flex min-h-[24px] min-w-[24px] items-center justify-center border border-[#36404A] bg-[#161B20] px-2 text-[9px] uppercase tracking-[0.08em] text-[#A6B0B9] transition-colors hover:border-[#C85A32] hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
            >
              {frozen ? "Resume meter" : "Freeze meter"}
            </button>
          ) : null}
          <span className={live && frozen ? "text-[#E8845E]" : undefined}>
            {!live
              ? "DECORATIVE METER"
              : frozen
                ? "METER FROZEN"
                : "LIVE AMPLITUDE"}
          </span>
        </span>
      </div>
    </div>
  );
}

export function CallStageView({
  mode,
  transport,
  sessionKey,
  chapter,
  chapterTitle,
  trust,
  callTimer,
  latencyMs,
  codec,
  memories,
  turns,
  volumeRef,
  volumesLive,
  muted,
  callActive,
  incomingInvite,
  endingDelivered,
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
}: CallStageViewProps): React.ReactElement {
  const chapterPadded = padChapter(chapter);
  const trustValue = clamp(Math.round(trust), 0, 100);
  const latencyLabel = latencyMs === null ? "NOT MEASURED" : `${latencyMs}ms`;
  const sessionLabel = sessionKey ?? COPY.dossier.pendingSession;
  const sessionTitle = sessionKey ?? "Session key pending";
  const inviteCopy = incomingInvite ? COPY.incoming : COPY.ready;
  const endedCopy =
    transport === "simulation" ? COPY.simulationEnded : COPY.ended;
  const stageHeading =
    mode === "simulation"
      ? "02 // SESSION CONSOLE"
      : mode === "ended"
        ? transport === "simulation"
          ? "02 // SIMULATION CLOSED"
          : "02 // FINAL CALL RECORD"
        : mode === "incoming" && !incomingInvite
          ? "02 // LINE READY"
          : mode === "unavailable"
            ? "02 // LINE UNAVAILABLE"
            : COPY.sections.stage;
  const transcriptHeading =
    mode === "simulation"
      ? "03 // TRANSCRIPT"
      : mode === "ended"
        ? "03 // FINAL TRANSCRIPT"
        : mode === "incoming" && !incomingInvite
          ? "03 // TRANSCRIPT"
          : mode === "unavailable"
            ? "03 // TRANSCRIPT"
            : COPY.sections.transcript;
  const codecLabel =
    transport === "voice" && mode !== "incoming" ? codec : "TEXT";
  const statusLabel =
    mode === "incoming"
      ? incomingInvite
        ? COPY.status.incoming
        : COPY.status.ready
      : mode === "active"
        ? callActive
          ? COPY.status.active
          : COPY.status.standby
        : mode === "ended"
          ? COPY.status.ended
          : mode === "simulation"
            ? COPY.status.simulation
            : COPY.status.unavailable;

  const transcriptTurns = mode === "incoming" ? [] : turns;
  const transcriptEmpty =
    mode === "incoming"
      ? inviteCopy.transcriptEmpty
      : mode === "ended"
        ? endedCopy.transcriptEmpty
        : mode === "unavailable"
          ? COPY.unavailable.transcriptEmpty
          : mode === "active"
            ? COPY.active.transcriptEmpty
            : mode === "simulation"
              ? COPY.simulation.transcriptEmpty
              : COPY.transcript.empty;

  const timerLabel =
    mode === "active"
      ? `${COPY.active.timer}: ${callTimer}`
      : mode === "simulation"
        ? `${COPY.simulation.timer}: ${callTimer}`
        : mode === "ended"
          ? transport === "simulation"
            ? `${COPY.simulation.timer}: ${callTimer}`
            : `${COPY.ended.timer}: ${callTimer}`
          : mode === "incoming"
            ? inviteCopy.awaiting
            : COPY.unavailable.timer;

  const handleSimulationSubmit = (
    event: React.FormEvent<HTMLFormElement>,
  ): void => {
    event.preventDefault();
    if (
      rateLimit !== null ||
      simulationSending ||
      simulationText.trim().length === 0
    ) {
      return;
    }
    onSimulationSubmit();
  };

  const renderRateLimitBanner = (): React.ReactElement | null => {
    if (!rateLimit) return null;
    return (
      <RateLimitBanner
        compact
        remainingSeconds={rateLimit.remainingSeconds}
        totalWindowSeconds={rateLimit.totalWindowSeconds}
        detailText={rateLimit.detailText}
      />
    );
  };

  const renderSimulationForm = (): React.ReactElement => (
    <form
      onSubmit={handleSimulationSubmit}
      className="mt-5 border border-[#262C33] bg-[#13171B]"
      noValidate
    >
      <label
        htmlFor="call-simulation-input"
        className="block border-b border-[#262C33] px-4 py-2.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#A6B0B9]"
      >
        {COPY.simulation.label}
      </label>

      <div className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
        <input
          id="call-simulation-input"
          name="simulation"
          type="text"
          value={simulationText}
          onChange={(event) => onSimulationTextChange(event.target.value)}
          maxLength={1000}
          autoComplete="off"
          placeholder={COPY.simulation.placeholder}
          disabled={simulationSending}
          className="min-h-[44px] min-w-0 flex-1 border border-[#36404A] bg-[#111417] px-3 font-mono text-sm text-[#EFECE6] transition-colors placeholder:text-[#7C8792] focus:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] disabled:cursor-not-allowed disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={
            rateLimit !== null ||
            simulationSending ||
            simulationText.trim().length === 0
          }
          aria-busy={simulationSending}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 border border-[#C85A32] bg-[#B24822] px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFFFFF] transition-colors hover:border-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EFECE6] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send
            className="h-3.5 w-3.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>
            {simulationSending
              ? COPY.simulation.sending
              : COPY.simulation.send}
          </span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#262C33] px-4 py-2 font-mono text-[9px] uppercase tracking-[0.08em] text-[#7C8792]">
        <span>{COPY.simulation.enterHint}</span>
        <span>
          {simulationSending
            ? COPY.simulation.processing
            : COPY.simulation.readyStatus}
        </span>
      </div>
    </form>
  );

  const renderStatusNotes = (): React.ReactElement | null => {
    if (!statusMessage && !error) {
      return null;
    }
    return (
      <div className="mt-4 space-y-2">
        {statusMessage ? (
          <p
            role="status"
            aria-live="polite"
            className="min-w-0 break-words border border-[#262C33] bg-[#161B20] px-3 py-2 font-mono text-[10.5px] leading-relaxed text-[#A6B0B9]"
          >
            {statusMessage}
          </p>
        ) : null}
        {error ? (
          <p
            role="status"
            aria-live="polite"
            className="min-w-0 break-words border border-[#C85A32]/60 bg-[#251411] px-3 py-2 font-mono text-[10.5px] leading-relaxed text-[#E8845E]"
          >
            {error}
          </p>
        ) : null}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#111417] text-[#EFECE6] selection:bg-[#C85A32]/30 selection:text-[#EFECE6]">
      <a
        href="#call-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:inline-flex focus:min-h-[40px] focus:items-center focus:border focus:border-[#C85A32] focus:bg-[#1B1310] focus:px-4 focus:font-mono focus:text-[10px] focus:uppercase focus:tracking-[0.12em] focus:text-[#EFECE6] focus:outline-2 focus:outline-offset-2 focus:outline-[#EFECE6]"
      >
        {COPY.meta.skip}
      </a>

      <header className="sticky top-0 z-40 border-b border-[#262C33] bg-[#111417]">
        <div className="mx-auto flex min-h-14 w-full max-w-[1360px] flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-x border-[#262C33] px-2.5 py-1.5 sm:h-14 sm:flex-nowrap sm:gap-4 sm:px-6 sm:py-0 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <a
              href="/"
              aria-label={COPY.nav.home}
              className="inline-flex shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
            >
              <span className="inline-flex sm:hidden">
                <OffByOneLogo
                  variant="icon"
                  theme="dark"
                  size={24}
                  interactive={false}
                />
              </span>
              <span className="hidden sm:inline-flex">
                <OffByOneLogo
                  variant="compact"
                  theme="dark"
                  size={24}
                  interactive={false}
                />
              </span>
            </a>
            <span className="hidden font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#7C8792] lg:inline">
              {COPY.meta.breadcrumb}
            </span>
          </div>

          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            <a
              href="/judge"
              className="inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap border border-[#2E363E] px-2 font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:text-[#E8845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] sm:px-2.5"
            >
              <span className="sm:hidden">{COPY.nav.judge}</span>
              <span className="hidden sm:inline">{COPY.nav.judgeFull}</span>
            </a>

            <a
              href="/docs"
              className="inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap border border-[#2E363E] px-2 font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:text-[#E8845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] sm:px-2.5"
            >
              {COPY.nav.docs}
            </a>

            <button
              type="button"
              onClick={onOpenPstn}
              aria-label={COPY.nav.phoneFull}
              title={COPY.nav.phoneFull}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap border border-[#36404A] bg-[#161B20] px-2 font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] sm:px-2.5"
            >
              <PhoneCall
                className="h-3.5 w-3.5 text-[#A6B0B9]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="sm:hidden">{COPY.nav.phone}</span>
              <span className="hidden sm:inline">{COPY.nav.phoneFull}</span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              aria-label={COPY.nav.refresh}
              title={COPY.nav.refresh}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center border border-[#36404A] bg-[#161B20] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
            >
              <RefreshCw
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>

            <a
              href="/"
              aria-label={COPY.nav.exitFull}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap border border-[#36404A] bg-[#161B20] px-2 font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] sm:px-2.5"
            >
              <ArrowLeft
                className="hidden h-3.5 w-3.5 sm:block"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{COPY.nav.exit}</span>
            </a>
          </div>
        </div>
      </header>

      <main
        id="call-main"
        tabIndex={-1}
        className="obo-hairline-grid mx-auto grid w-full max-w-[1360px] scroll-mt-14 flex-1 grid-cols-1 border-x border-[#262C33] lg:grid-cols-12"
      >
        <section
          aria-labelledby="audio-stage-heading"
          className="order-1 flex flex-col justify-between border-b border-[#262C33] p-5 sm:p-6 lg:order-2 lg:col-span-6 lg:border-b-0 lg:border-r lg:p-8"
        >
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#A6B0B9]">
              {stageHeading}
            </p>

            {mode === "incoming" ? (
              <div className="mt-5 border border-[#262C33] bg-[#13171B] p-5 sm:p-7">
                <p className="inline-flex items-center gap-2 border-l-2 border-[#C85A32] pl-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#E8845E]">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2 w-2 bg-[#C85A32] motion-safe:animate-pulse"
                  />
                  {inviteCopy.eyebrow}
                </p>

                <h1
                  id="audio-stage-heading"
                  className="mt-4 font-serif text-4xl font-normal leading-[1.02] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl"
                >
                  <span className="block">{inviteCopy.titleLead}</span>{" "}
                  <span className="block italic text-[#C85A32]">
                    {inviteCopy.titleItalic}
                  </span>
                </h1>

                <p className="mt-4 max-w-[56ch] font-display text-sm leading-[1.7] text-[#A6B0B9]">
                  {inviteCopy.body}
                </p>

                <StageImage timerLabel={timerLabel} dimmed />

                {rateLimit ? (
                  <div className="mt-5">{renderRateLimitBanner()}</div>
                ) : null}

                <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={onAnswer}
                    disabled={rateLimit !== null}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2.5 border border-[#C85A32] bg-[#B24822] px-6 text-sm font-semibold text-[#FFFFFF] transition-colors hover:border-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EFECE6] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <PhoneCall
                      className="h-4 w-4"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{inviteCopy.answer}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenPstn}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 border border-[#36404A] bg-[#161B20] px-5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                  >
                    <PhoneCall
                      className="h-3.5 w-3.5 text-[#A6B0B9]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{inviteCopy.phone}</span>
                  </button>

                  {!incomingInvite ? (
                    <button
                      type="button"
                      onClick={onUseSimulation}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 border border-[#2E363E] px-5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#A6B0B9] transition-colors hover:border-[#C85A32] hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                    >
                      <span>{COPY.ready.simulation}</span>
                    </button>
                  ) : null}
                </div>

                <p className="mt-4 border border-[#262C33] bg-[#161B20] px-3 py-2 font-mono text-[9.5px] uppercase leading-[1.6] tracking-[0.08em] text-[#7C8792]">
                  {inviteCopy.note}
                </p>

                {renderStatusNotes()}
              </div>
            ) : null}

            {mode === "active" ? (
              <div className="mt-4">
                <p className="inline-flex items-center gap-2 border-l-2 border-[#C85A32] pl-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#E8845E]">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2 w-2 bg-[#C85A32] motion-safe:animate-pulse"
                  />
                  {COPY.active.eyebrow}
                </p>

                <h1
                  id="audio-stage-heading"
                  className="mt-4 font-serif text-4xl font-normal leading-[1.02] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl"
                >
                  <span className="block">{COPY.active.titleLead}</span>{" "}
                  <span className="block italic text-[#C85A32]">
                    {COPY.active.titleItalic}
                  </span>
                </h1>

                <StageImage timerLabel={timerLabel} />
                <SignalMeter
                  volumeRef={volumeRef}
                  volumesLive={volumesLive}
                  muted={muted}
                />
                {renderStatusNotes()}

                {rateLimit ? (
                  <div className="mt-5">{renderRateLimitBanner()}</div>
                ) : null}
              </div>
            ) : null}

            {mode === "ended" ? (
              <div className="mt-5 border border-[#262C33] bg-[#13171B] p-5 sm:p-7">
                <p className="inline-flex items-center gap-2 border-l-2 border-[#C85A32] pl-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#E8845E]">
                  {endedCopy.eyebrow}
                </p>

                <h1
                  id="audio-stage-heading"
                  className="mt-4 font-serif text-4xl font-normal leading-[1.02] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl"
                >
                  <span className="block">{endedCopy.titleLead}</span>{" "}
                  <span className="block italic text-[#C85A32]">
                    {endedCopy.titleItalic}
                  </span>
                </h1>

                <p className="mt-4 max-w-[56ch] font-display text-sm leading-[1.7] text-[#A6B0B9]">
                  {endedCopy.body}
                </p>

                <StageImage timerLabel={timerLabel} dimmed />

                <dl className="mt-5 grid grid-cols-1 gap-2 border border-[#262C33] bg-[#13171B] p-3.5 font-mono text-[10.5px] sm:grid-cols-2">
                  <div className={ROW_CLASS}>
                    <dt className={TERM_CLASS}>{COPY.dossier.chapter}</dt>
                    <dd className={VALUE_CLASS}>
                      {chapterPadded} / {chapterTitle}
                    </dd>
                  </div>
                  <div className={ROW_CLASS}>
                    <dt className={TERM_CLASS}>{COPY.dossier.trust}</dt>
                    <dd className={VALUE_CLASS}>{trustValue} / 100</dd>
                  </div>
                  <div className={ROW_CLASS}>
                    <dt className={TERM_CLASS}>{COPY.dossier.latency}</dt>
                    <dd className={VALUE_CLASS}>{latencyLabel}</dd>
                  </div>
                  <div className={ROW_CLASS}>
                    <dt className={TERM_CLASS}>{COPY.dossier.codec}</dt>
                    <dd className={VALUE_CLASS} title={codecLabel}>
                      {codecLabel}
                    </dd>
                  </div>
                </dl>

                {rateLimit ? (
                  <div className="mt-5">{renderRateLimitBanner()}</div>
                ) : null}

                <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={onOpenEnding}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2.5 border border-[#C85A32] bg-[#B24822] px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFFFFF] transition-colors hover:border-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EFECE6]"
                  >
                    <span>{endedCopy.openEnding}</span>
                    <ArrowRight
                      className="h-3.5 w-3.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>

                  {!endingDelivered ? (
                    <button
                      type="button"
                      onClick={onAnswer}
                      disabled={rateLimit !== null}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 border border-[#36404A] bg-[#161B20] px-5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <PhoneCall
                        className="h-3.5 w-3.5 text-[#A6B0B9]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>{endedCopy.callAgain}</span>
                    </button>
                  ) : null}
                </div>

                {renderStatusNotes()}
              </div>
            ) : null}

            {mode === "simulation" ? (
              <div className="mt-4">
                <p className="inline-flex items-center gap-2 border-l-2 border-[#C85A32] pl-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#E8845E]">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2 w-2 bg-[#C85A32]"
                  />
                  {COPY.simulation.eyebrow}
                </p>

                <h1
                  id="audio-stage-heading"
                  className="mt-4 font-serif text-4xl font-normal leading-[1.02] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl"
                >
                  <span className="block">{COPY.simulation.titleLead}</span>{" "}
                  <span className="block italic text-[#C85A32]">
                    {COPY.simulation.titleItalic}
                  </span>
                </h1>

                <p className="mt-4 max-w-[56ch] font-display text-sm leading-[1.7] text-[#A6B0B9]">
                  {COPY.simulation.body}
                </p>

                {simulationAvailable ? (
                  <>
                    {rateLimit ? (
                      <div className="mt-5">{renderRateLimitBanner()}</div>
                    ) : null}
                    {renderSimulationForm()}
                    {renderStatusNotes()}
                  </>
                ) : (
                  <p className="mt-5 border border-[#262C33] bg-[#161B20] px-4 py-3 font-mono text-[10.5px] leading-relaxed text-[#7C8792]">
                    {COPY.simulation.noSimulation}
                  </p>
                )}

                <StageImage timerLabel={timerLabel} dimmed />
                <SignalMeter
                  volumeRef={volumeRef}
                  volumesLive={volumesLive}
                  muted={muted}
                />

                <p className="mt-4 border-l-2 border-[#C85A32] pl-3 font-mono text-[9.5px] uppercase leading-[1.6] tracking-[0.08em] text-[#7C8792]">
                  {COPY.simulation.formHint}
                </p>
              </div>
            ) : null}

            {mode === "unavailable" ? (
              <div className="mt-5 border border-[#262C33] bg-[#13171B] p-5 sm:p-7">
                <p className="inline-flex items-center gap-2 border-l-2 border-[#C85A32] pl-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#E8845E]">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2 w-2 bg-[#C85A32]"
                  />
                  {COPY.unavailable.eyebrow}
                </p>

                <h1
                  id="audio-stage-heading"
                  className="mt-4 font-serif text-4xl font-normal leading-[1.02] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl"
                >
                  <span className="block">{COPY.unavailable.titleLead}</span>{" "}
                  <span className="block italic text-[#C85A32]">
                    {COPY.unavailable.titleItalic}
                  </span>
                </h1>

                <p className="mt-4 max-w-[56ch] font-display text-sm leading-[1.7] text-[#A6B0B9]">
                  {COPY.unavailable.body}
                </p>

                {error || statusMessage ? (
                  <p
                    role="status"
                    aria-live="polite"
                    className={`mt-4 min-w-0 break-words border px-3 py-2 font-mono text-[10.5px] leading-relaxed ${
                      error
                        ? "border-[#C85A32]/60 bg-[#251411] text-[#E8845E]"
                        : "border-[#262C33] bg-[#161B20] text-[#A6B0B9]"
                    }`}
                  >
                    {error ?? statusMessage}
                  </p>
                ) : null}

                {rateLimit ? (
                  <div className="mt-4">{renderRateLimitBanner()}</div>
                ) : null}

                {simulationAvailable ? (
                  renderSimulationForm()
                ) : (
                  <p className="mt-5 border border-[#262C33] bg-[#161B20] px-4 py-3 font-mono text-[10.5px] leading-relaxed text-[#7C8792]">
                    {COPY.unavailable.noSimulation}
                  </p>
                )}

                <StageImage timerLabel={timerLabel} dimmed />

                <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={onOpenPstn}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2.5 border border-[#C85A32] bg-[#B24822] px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFFFFF] transition-colors hover:border-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EFECE6]"
                  >
                    <PhoneCall
                      className="h-3.5 w-3.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{COPY.unavailable.phone}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onRefresh}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 border border-[#36404A] bg-[#161B20] px-5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                  >
                    <RefreshCw
                      className="h-3.5 w-3.5 text-[#A6B0B9]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{COPY.unavailable.refresh}</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {mode === "active" ? (
            <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={muted}
                onClick={onToggleMute}
                className={`inline-flex min-h-[46px] items-center justify-center gap-2 border font-display text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] ${
                  muted
                    ? "border-[#C85A32] bg-[#1B1310] text-[#EFECE6]"
                    : "border-[#36404A] bg-[#161B20] text-[#EFECE6] hover:border-[#55616D]"
                }`}
              >
                {muted ? (
                  <MicOff
                    className="h-4 w-4 text-[#E8845E]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                ) : (
                  <Mic
                    className="h-4 w-4 text-[#A6B0B9]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
                <span>{muted ? COPY.active.unmute : COPY.active.mute}</span>
              </button>

              <button
                type="button"
                onClick={onEnd}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 border border-[#C85A32] bg-[#B24822] text-sm font-semibold text-[#FFFFFF] transition-colors hover:border-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EFECE6]"
              >
                <PhoneOff
                  className="h-4 w-4"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{COPY.active.end}</span>
              </button>
            </div>
          ) : null}
        </section>

        <aside
          aria-labelledby="call-dossier-heading"
          className="order-2 flex flex-col justify-between border-b border-[#262C33] p-5 sm:p-6 lg:order-1 lg:col-span-3 lg:border-b-0 lg:border-r"
        >
          <div>
            <h2
              id="call-dossier-heading"
              className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#A6B0B9]"
            >
              {COPY.sections.dossier}
            </h2>

            <div className="mt-5 border-l-2 border-[#C85A32] pl-3.5">
              <p className="font-mono text-sm font-semibold uppercase tracking-[0.06em] text-[#EFECE6]">
                {COPY.character.name}
              </p>
              <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#7C8792]">
                {COPY.character.meta}
              </p>
            </div>

            <dl className="mt-5 space-y-2.5 border-t border-[#262C33] pt-5 font-mono text-[10.5px]">
              <div className={ROW_CLASS}>
                <dt className={TERM_CLASS}>{COPY.dossier.session}</dt>
                <dd
                  className={`${VALUE_CLASS} max-w-[62%] truncate`}
                  title={sessionTitle}
                >
                  {sessionLabel}
                </dd>
              </div>
              <div className={ROW_CLASS}>
                <dt className={TERM_CLASS}>{COPY.dossier.chapter}</dt>
                <dd className={VALUE_CLASS}>
                  {chapterPadded} / {chapterTitle}
                </dd>
              </div>
              <div className={ROW_CLASS}>
                <dt className={TERM_CLASS}>{COPY.dossier.status}</dt>
                <dd className={VALUE_CLASS}>{statusLabel}</dd>
              </div>
              <div className={ROW_CLASS}>
                <dt className={TERM_CLASS}>{COPY.dossier.trust}</dt>
                <dd className={VALUE_CLASS}>{trustValue} / 100</dd>
              </div>
              <div className={ROW_CLASS}>
                <dt className={TERM_CLASS}>{COPY.dossier.latency}</dt>
                <dd className={VALUE_CLASS}>{latencyLabel}</dd>
              </div>
              <div className={ROW_CLASS}>
                <dt className={TERM_CLASS}>{COPY.dossier.codec}</dt>
                <dd className={VALUE_CLASS} title={codecLabel}>
                  {codecLabel}
                </dd>
              </div>
            </dl>

            <div className="mt-6 border border-[#262C33] bg-[#13171B] p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#A6B0B9]">
                  {COPY.dossier.memories}
                </h3>
                <span className="shrink-0 border border-[#262C33] px-1.5 py-0.5 font-mono text-[9px] text-[#7C8792]">
                  {memories.length}
                </span>
              </div>

              {memories.length === 0 ? (
                <p className="mt-3 border border-dashed border-[#262C33] px-2.5 py-3 font-mono text-[10px] leading-[1.55] text-[#7C8792]">
                  {COPY.dossier.memoriesEmpty}
                </p>
              ) : (
                <ul className="mt-3 space-y-2 font-mono">
                  {memories.map((memory) => (
                    <li
                      key={memory.id}
                      title={memory.verbatim}
                      className={`min-w-0 border px-2.5 py-2 ${
                        memory.flagged
                          ? "border-[#C85A32]/70 border-l-2 border-l-[#C85A32] bg-[#1B1310]"
                          : "border-[#262C33] bg-[#161B20]"
                      }`}
                    >
                      <span className="block min-w-0 break-words text-[10.5px] leading-[1.5] text-[#EFECE6]">
                        {memory.label}
                      </span>
                      <span className="mt-1 block min-w-0 break-words text-[9px] uppercase leading-[1.5] tracking-[0.06em] text-[#7C8792]">
                        {memory.flagged ? "FLAGGED" : "ACTIVE"} | {memory.kind}{" "}
                        | CH. {memory.chapter} | CONF{" "}
                        {memory.confidence.toFixed(2)}
                      </span>
                      {memory.summary ? (
                        <span className="mt-1 block min-w-0 break-words text-[10px] leading-[1.5] text-[#A6B0B9]">
                          {memory.summary}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <p className="mt-8 border border-[#262C33] bg-[#13171B] p-3.5 font-mono text-[9px] uppercase leading-[1.6] tracking-[0.08em] text-[#7C8792]">
            {COPY.dossier.preRoll}
          </p>
        </aside>

        <section
          aria-labelledby="transcript-feed-heading"
          className="order-3 flex flex-col justify-between p-5 sm:p-6 lg:col-span-3"
        >
          <div className="flex min-h-0 flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="transcript-feed-heading"
                className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#A6B0B9]"
              >
                {transcriptHeading}
              </h2>
              <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.08em] text-[#7C8792]">
                {transcriptTurns.length} {COPY.transcript.countSuffix}
              </span>
            </div>

            <div className="mt-4">
              <TranscriptFeed
                turns={transcriptTurns}
                emptyLabel={transcriptEmpty}
              />
            </div>
          </div>

          <div className="mt-6 border-t border-[#262C33] pt-4 font-mono text-[9px] uppercase leading-[1.6] tracking-[0.08em] text-[#7C8792]">
            <p className="min-w-0 break-words">
              {mode === "simulation" || mode === "unavailable"
                ? "TEXT SIMULATION // SAME STATE MACHINE // NO AUDIO STORED"
                : mode === "ended"
                  ? "CALL ENDED // TRANSCRIPT FINAL // NO AUDIO STORED"
                  : mode === "incoming"
                    ? incomingInvite
                      ? "INCOMING CALL // ANSWER TO BEGIN // NO AUDIO STORED"
                      : "LINE READY // CALL MIRA OR USE TEXT // NO AUDIO STORED"
                    : COPY.transcript.relay}
            </p>
            <p className="mt-2 min-w-0 break-words">
              {COPY.footer.latency}: {latencyLabel} | {COPY.dossier.codec}:{" "}
              {codecLabel}
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#262C33] bg-[#0B0E11]">
        <div className="mx-auto flex w-full max-w-[1360px] flex-wrap items-center justify-between gap-x-4 gap-y-2 border-x border-[#262C33] px-3 py-3 font-mono text-[9px] uppercase tracking-[0.08em] text-[#7C8792] sm:px-6 lg:px-8">
          <p className="min-w-0 break-words">{COPY.footer.privacy}</p>

          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <span>{COPY.footer.session}:</span>
              <code
                className="inline-block max-w-[180px] truncate align-bottom text-[#EFECE6]"
                title={sessionTitle}
              >
                {sessionLabel}
              </code>
            </span>
            <span>
              {COPY.footer.chapter}:{" "}
              <strong className="text-[#EFECE6]">{chapterPadded}</strong>
            </span>
            <span>
              {COPY.footer.trust}:{" "}
              <strong className="text-[#EFECE6]">{trustValue}/100</strong>
            </span>
            <span>
              {COPY.footer.latency}:{" "}
              <strong className="text-[#EFECE6]">{latencyLabel}</strong>
            </span>

            <button
              type="button"
              onClick={onOpenPstn}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap border border-[#36404A] bg-[#161B20] px-2.5 text-[9px] uppercase tracking-[0.08em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:text-[#E8845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
            >
              <PhoneCall
                className="h-3.5 w-3.5 text-[#A6B0B9]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {COPY.footer.phone}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default CallStageView;

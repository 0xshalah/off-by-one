"use client";

import React, { useState } from "react";
import { ArrowRight, Phone, Radio } from "lucide-react";
import heroData from "@/content/offbyone-hero.en.json";
// Import your OffByOneLogo from off-by-one-brand-kit-hq.zip:
// import { OffByOneLogo } from "@/components/brand/OffByOneLogo";

const ACOUSTIC_BARS = [
  14, 24, 38, 18, 52, 30, 62, 26, 44, 20, 36, 16, 28, 48, 66, 34, 24, 32,
  18, 12, 16, 22, 28, 18, 12, 18, 26, 16, 12, 22, 32, 20, 14, 18, 22, 14,
];

interface OffByOneHeroProps {
  /** Optional callback to launch the Twilio Voice JS SDK browser session */
  onAnswerCall?: (chapterNumber: string) => void;
  /** Optional callback to open PSTN dial-in modal/drawer */
  onCallByPhone?: () => void;
}

/**
 * Off by One: Awwwards Editorial Hero Section
 * - A24 coastal kitchen visual frame + Teenage Engineering acoustic meter + 5-Call Chapter Rail
 * - Strictly sharp rectangular geometry (zero capsule pills, zero em/en dashes)
 * - Full keyboard navigation on the 5-call Chapter Rail (ArrowLeft / ArrowRight / Home / End)
 */
export function OffByOneHero({ onAnswerCall, onCallByPhone }: OffByOneHeroProps) {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isRinging, setIsRinging] = useState<boolean>(true);

  const chapter = heroData.chapters[activeIndex];

  const handleRailKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const total = heroData.chapters.length;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setActiveIndex((idx + 1) % total);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveIndex((idx - 1 + total) % total);
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIndex(total - 1);
    }
  };

  return (
    <div className="min-h-screen bg-[#111417] text-[#EFECE6] selection:bg-[#C85A32]/30 selection:text-[#EFECE6]">
      {/* TOP HAIRLINE NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-[#262C33] bg-[#111417]/92 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Left: Replace inline fallback mark with <OffByOneLogo variant="compact" theme="dark" size={30} ringing={isRinging} /> */}
          <a
            href="#top"
            className="inline-flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
            aria-label="Off by One: Five Calls, One Memory"
          >
            <svg
              width={28}
              height={28}
              viewBox="0 0 320 320"
              fill="none"
              aria-hidden="true"
              className={isRinging ? "obo-mark obo-mark-ringing" : "obo-mark"}
            >
              <path
                d="M 142.00,52.28 A 116.00,116.00 0 1,0 142.00,283.72 L 142.00,237.54 A 70.00,70.00 0 1,1 142.00,98.46 Z"
                fill="#EFECE6"
              />
              <path
                className="obo-right-arc"
                d="M 158.00,44.28 A 116.00,116.00 0 1,1 158.00,275.72 L 158.00,229.54 A 70.00,70.00 0 1,0 158.00,90.46 Z"
                fill="#EFECE6"
              />
              <rect className="obo-signal-dot" x="236" y="40" width="36" height="36" fill="#C85A32" />
            </svg>
            <span className="font-display text-lg font-semibold tracking-[-0.025em] text-[#EFECE6]">
              Off by One
            </span>
          </a>

          {/* Center Navigation */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-8 md:flex">
            {heroData.navbar.links.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-sm text-[#A6B0B9] transition-colors hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Right Actions: Flat outlined controls so Hero Answer Call 01 stays the sole solid terracotta CTA */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onCallByPhone}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-[2px] border border-[#262C33] bg-transparent px-3.5 text-xs font-medium tracking-wide text-[#EFECE6] transition-colors hover:border-[#55616D] hover:bg-[#161B20] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
            >
              <Phone className="h-3.5 w-3.5 text-[#A6B0B9]" strokeWidth={1.75} aria-hidden="true" />
              <span>{heroData.navbar.secondaryAction.label}</span>
            </button>
            <a
              href={heroData.navbar.primaryAction.href}
              className="hidden min-h-[40px] items-center rounded-[2px] border border-[#C85A32]/70 bg-[#C85A32]/10 px-4 font-mono text-xs font-medium uppercase tracking-[0.08em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:bg-[#C85A32]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] sm:inline-flex"
            >
              {heroData.navbar.primaryAction.label}
            </a>
          </div>
        </div>
      </header>

      {/* MAIN HERO ARCHITECTURAL SHELL */}
      <main
        id="top"
        style={{
          backgroundImage: "url('/assets/svg/obsidian-hairline-grid.svg')",
          backgroundSize: "96px 96px",
        }}
        className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1360px] flex-col justify-between border-x border-[#262C33]"
      >
        {/* ASYMMETRIC 2-COLUMN HERO STAGE */}
        <div className="grid flex-1 grid-cols-1 lg:grid-cols-12">
          {/* LEFT COLUMN: MONUMENTAL EDITORIAL COPY & PRIMARY CTA */}
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-6 lg:border-r lg:border-[#262C33] lg:px-12 lg:py-10">
            <p className="border-l-2 border-[#C85A32] pl-3 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#A6B0B9]">
              {chapter.callLabel} / {chapter.title} / {heroData.hero.eyebrowSuffix}
            </p>

            <h1 className="mt-5 font-serif text-5xl font-normal leading-[1.04] tracking-[-0.02em] text-[#EFECE6] sm:text-6xl xl:text-[66px]">
              <span className="block">{heroData.hero.headlineLine1}</span>
              <span className="block">
                {heroData.hero.headlineLine2Prefix}
                <em className="italic text-[#C85A32]">{heroData.hero.headlineLine2Italic}</em>
              </span>
            </h1>

            <p className="mt-5 max-w-[520px] font-display text-[15px] leading-[1.65] text-[#B8C1CA] sm:text-base">
              {heroData.hero.subheadline}
            </p>

            {/* Primary & Secondary CTAs (Strictly sharp rectangular geometry) */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onAnswerCall?.(chapter.number)}
                className="inline-flex min-h-[46px] items-center gap-2.5 rounded-[2px] bg-[#B24822] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EFECE6]"
              >
                <span>Answer Call {chapter.number}</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>

              <a
                href={heroData.hero.secondaryCta.href}
                className="inline-flex min-h-[46px] items-center rounded-[2px] border border-[#2E363E] bg-[#161B20] px-5 py-2.5 font-mono text-xs font-medium tracking-[0.04em] text-[#EFECE6] transition-colors hover:border-[#55616D] hover:bg-[#1B2228] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
              >
                {heroData.hero.secondaryCta.label}
              </a>
            </div>

            {/* Mandatory Privacy & AI Voice Transparency Disclosure */}
            <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.1em] text-[#7C8792]">
              {heroData.hero.transparencyLine}
            </p>
          </div>

          {/* RIGHT COLUMN: A24 COASTAL KITCHEN FRAME + ACOUSTIC INSTRUMENT TELEMETRY */}
          <div className="flex flex-col justify-between lg:col-span-6">
            {/* Cinematic Coastal Kitchen Frame */}
            <div className="p-5 sm:p-7 lg:p-8">
              <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#262C33] bg-[#0B0E11]">
                <img
                  src="/assets/images/kitchen-landline-hero.webp"
                  alt="Vintage black kitchen landline telephone beside a kraft cardboard box marked 8920 and 8921 overlooking a misty grey coastal ocean"
                  className="h-full w-full object-cover"
                />

                {/* Top-Left Swiss Instrument Tag (Interactive Ring Toggle) */}
                <button
                  type="button"
                  onClick={() => setIsRinging((r) => !r)}
                  aria-pressed={isRinging}
                  className="absolute left-3.5 top-3.5 inline-flex items-center gap-2.5 rounded-[2px] border border-[#2E363E] bg-[#111417]/92 px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-[#C85A32]"
                >
                  <span
                    className={`inline-block h-2 w-2 rounded-none bg-[#C85A32] ${
                      isRinging ? "motion-safe:animate-pulse" : "opacity-40"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{isRinging ? heroData.hero.stageTags.topLeft : "LINE STANDBY / MUTED"}</span>
                </button>

                {/* Bottom-Right Off-by-One Archival Box Index Tag */}
                <div className="pointer-events-none absolute bottom-3.5 right-3.5 rounded-[2px] border border-[#2E363E] bg-[#111417]/92 px-3 py-1.5 font-mono text-[11px] tracking-[0.06em] text-[#EFECE6]">
                  {heroData.hero.stageTags.bottomRight}
                </div>
              </div>
            </div>

            {/* Teenage Engineering-Inspired Acoustic Signal & Telemetry Strip */}
            <div className="border-t border-[#262C33] bg-[#13171B]/90">
              <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-7 lg:px-8">
                {/* 36 Razor-Sharp Vertical 2px Acoustic Bars */}
                <div
                  className="flex h-9 items-center gap-[4px]"
                  role="img"
                  aria-label="Live landline acoustic signal meter"
                >
                  {ACOUSTIC_BARS.map((pct, i) => {
                    const activeBar = i < 18;
                    const scaledHeight = isRinging ? pct : Math.max(12, Math.round(pct * 0.35));
                    return (
                      <span
                        key={i}
                        style={{
                          height: `${scaledHeight}%`,
                          transitionDelay: `${(i % 6) * 25}ms`,
                        }}
                        className={`block w-[2px] rounded-none transition-[height,opacity] duration-200 motion-reduce:transition-none ${
                          activeBar ? "bg-[#C85A32]" : "bg-[#55616D]/75"
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Live State Machine Telemetry */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[#A6B0B9]">
                  <span>
                    TRUST: <strong className="text-[#EFECE6]">{chapter.trustDisplay}</strong>
                  </span>
                  <span aria-hidden="true" className="text-[#3C4650]">|</span>
                  <span>
                    MEMORY NODES: <strong className="text-[#EFECE6]">{chapter.memoryNodesDisplay}</strong>
                  </span>
                  <span aria-hidden="true" className="text-[#3C4650]">|</span>
                  <span className="inline-flex items-center gap-1.5 text-[#EFECE6]">
                    <Radio className="h-3 w-3 text-[#C85A32]" strokeWidth={1.75} aria-hidden="true" />
                    {heroData.hero.telemetryDefaults.lineStatus}
                  </span>
                </div>
              </div>

              {/* Active Chapter Narrative & Deterministic Gate Readout */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#262C33] px-5 py-3 text-xs sm:px-7 lg:px-8">
                <p className="italic text-[#B8C1CA]">&ldquo;{chapter.sampleCue}&rdquo;</p>
                <span className="font-mono text-[11px] text-[#7C8792]">
                  GATE: <code className="text-[#EFECE6]">{chapter.gate}</code>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* FLUSH BOTTOM 5-CALL ARCHITECTURAL CHAPTER RAIL */}
        <div
          role="tablist"
          aria-label="Five-call story arc chapters"
          className="grid grid-cols-2 border-t border-[#262C33] sm:grid-cols-5"
        >
          {heroData.chapters.map((item, idx) => {
            const selected = idx === activeIndex;
            return (
              <button
                key={item.number}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveIndex(idx)}
                onKeyDown={(e) => handleRailKeyDown(e, idx)}
                className={`group relative flex min-h-[54px] items-center justify-between border-b border-r border-[#262C33] px-4 py-3 text-left font-mono text-xs uppercase tracking-[0.1em] transition-colors last:border-r-0 sm:border-b-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32] ${
                  selected
                    ? "bg-[#161B20] text-[#EFECE6]"
                    : "bg-[#111417] text-[#7C8792] hover:bg-[#151A1F] hover:text-[#EFECE6]"
                }`}
              >
                {/* Sharp 2px Top Terracotta Active Indicator */}
                {selected && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[2px] bg-[#C85A32]"
                  />
                )}
                <span>
                  <span className={selected ? "text-[#C85A32]" : "text-[#55616D]"}>
                    {item.number}
                  </span>{" "}
                  {item.title}
                </span>
                <span className="hidden text-[10px] text-[#55616D] xl:inline">
                  {item.interruptSensitivity.toUpperCase()}
                </span>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}

export default OffByOneHero;

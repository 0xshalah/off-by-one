"use client";

import React, { useRef, useState } from "react";
import { ArrowRight, Phone, Radio } from "lucide-react";
import { OffByOneLogo } from "@/components/OffByOneLogo";
import heroData from "@/content/offbyone-landing.en.json";

const ACOUSTIC_BARS = [
  14, 24, 38, 18, 52, 30, 62, 26, 44, 20, 36, 16, 28, 48, 66, 34, 24, 32,
  18, 12, 16, 22, 28, 18, 12, 18, 26, 16, 12, 22, 32, 20, 14, 18, 22, 14,
];

interface OffByOneHeroProps {
  /** Optional callback to launch the Twilio Voice JS SDK browser session */
  onAnswerCall?: (chapterNumber: string) => void;
  /** Optional callback to open the PSTN dial-in experience */
  onCallByPhone?: () => void;
}

/**
 * Off by One: editorial hero section.
 * - A24 coastal kitchen frame, acoustic meter, and a 5-call chapter rail
 * - Sharp rectangular geometry (zero capsule pills, zero em/en dashes)
 * - Keyboard navigation on the chapter rail (ArrowLeft / ArrowRight / Home / End)
 */
export function OffByOneHero({ onAnswerCall, onCallByPhone }: OffByOneHeroProps) {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isRinging, setIsRinging] = useState<boolean>(true);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const railRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const chapters = heroData.theArc.chapters;
  const chapter = chapters[activeIndex];

  const handleRailKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const total = chapters.length;
    let next: number | null = null;

    if (e.key === "ArrowRight") {
      next = (idx + 1) % total;
    } else if (e.key === "ArrowLeft") {
      next = (idx - 1 + total) % total;
    } else if (e.key === "Home") {
      next = 0;
    } else if (e.key === "End") {
      next = total - 1;
    }

    if (next === null) return;
    e.preventDefault();
    setActiveIndex(next);
    railRefs.current[next]?.focus();
  };

  return (
    <section
      aria-labelledby="hero-heading"
      className="bg-[#111417] text-[#EFECE6] selection:bg-[#C85A32]/30 selection:text-[#EFECE6]"
    >
      {/* TOP HAIRLINE NAVBAR */}
      <header className="sticky top-0 z-40 border-b border-[#262C33] bg-[#111417]/92 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
            aria-label={heroData.meta.brandName + ": " + heroData.meta.brandSubtitle}
          >
            <OffByOneLogo
              variant="compact"
              theme="dark"
              size={30}
              ringing={isRinging}
            />
          </a>

          {/* Center Navigation */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-8 lg:flex">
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

          {/* Right Actions: outlined controls keep Hero Answer Call as the only solid CTA */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onCallByPhone}
              className="hidden min-h-[40px] items-center gap-2 rounded-[2px] border border-[#262C33] bg-transparent px-3.5 text-xs font-medium tracking-wide text-[#EFECE6] transition-colors hover:border-obo-hairline-hover hover:bg-[#161B20] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] sm:inline-flex"
            >
              <Phone className="h-3.5 w-3.5 text-[#A6B0B9]" strokeWidth={1.75} aria-hidden="true" />
              <span>{heroData.navbar.secondaryAction.label}</span>
            </button>
            <a
              href={heroData.navbar.primaryAction.href}
              className="hidden min-h-[40px] items-center rounded-[2px] border border-[#C85A32]/70 bg-[#C85A32]/10 px-4 font-mono text-xs font-medium uppercase tracking-[0.08em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:bg-[#C85A32]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] lg:inline-flex"
            >
              {heroData.navbar.primaryAction.label}
            </a>

            {/* Mobile navigation toggle */}
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              className="inline-flex min-h-[40px] items-center rounded-[2px] border border-[#262C33] bg-transparent px-3 font-mono text-[11px] uppercase tracking-[0.1em] text-[#EFECE6] transition-colors hover:border-obo-hairline-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] lg:hidden"
            >
              {menuOpen ? "Close" : "Menu"}
            </button>
          </div>
        </div>

        {/* Mobile navigation panel */}
        <div
          id="mobile-nav"
          hidden={!menuOpen}
          className="border-t border-[#262C33] bg-[#111417] lg:hidden"
        >
          <nav aria-label="Mobile navigation" className="px-4 py-3">
            <ul className="divide-y divide-[#262C33]">
              {heroData.navbar.links.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-[44px] items-center text-sm text-[#A6B0B9] transition-colors hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onCallByPhone?.();
                }}
                className="flex min-h-[44px] items-center gap-2 rounded-[2px] border border-[#262C33] bg-transparent px-3.5 text-left text-sm text-[#EFECE6] transition-colors hover:border-obo-hairline-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
              >
                <Phone className="h-3.5 w-3.5 text-[#A6B0B9]" strokeWidth={1.75} aria-hidden="true" />
                <span>{heroData.navbar.secondaryAction.label}</span>
              </button>
              <a
                href={heroData.navbar.primaryAction.href}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-[2px] border border-[#C85A32]/70 bg-[#C85A32]/10 px-3.5 font-mono text-xs uppercase tracking-[0.08em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:bg-[#C85A32]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
              >
                {heroData.navbar.primaryAction.label}
              </a>
            </div>
          </nav>
        </div>
      </header>

      {/* MAIN HERO ARCHITECTURAL SHELL */}
      <div
        style={{
          backgroundImage: "url('/assets/svg/obsidian-hairline-grid.svg')",
          backgroundSize: "96px 96px",
        }}
        className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1360px] flex-col justify-between border-x border-[#262C33]"
      >
        {/* ASYMMETRIC 2-COLUMN HERO STAGE */}
        <div className="grid flex-1 grid-cols-1 lg:grid-cols-12">
          {/* LEFT COLUMN: EDITORIAL COPY & PRIMARY CTA */}
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-6 lg:border-r lg:border-[#262C33] lg:px-12 lg:py-10">
            <p className="border-l-2 border-[#C85A32] pl-3 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#A6B0B9]">
              {chapter.callLabel} / {chapter.title} / {heroData.hero.eyebrowSuffix}
            </p>

            <h1
              id="hero-heading"
              className="mt-5 font-serif text-5xl font-normal leading-[1.04] tracking-[-0.02em] text-[#EFECE6] sm:text-6xl xl:text-[66px]"
            >
              <span className="block">{heroData.hero.headlineLine1}</span>
              <span className="block">
                {heroData.hero.headlineLine2Prefix}
                <em className="italic text-[#C85A32]">{heroData.hero.headlineLine2Italic}</em>
              </span>
            </h1>

            <p className="mt-5 max-w-[520px] font-display text-[15px] leading-[1.65] text-obo-text-soft sm:text-base">
              {heroData.hero.subheadline}
            </p>

            {/* Primary & Secondary CTAs (strictly sharp rectangular geometry) */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onAnswerCall?.(chapter.number)}
                className="inline-flex min-h-[46px] items-center gap-2.5 rounded-[2px] bg-obo-terracotta-aa px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-obo-terracotta-soft hover:text-obo-obsidian focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EFECE6]"
              >
                <span>Answer Call {chapter.number}</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>

              <a
                href={heroData.hero.secondaryCta.href}
                className="inline-flex min-h-[46px] items-center rounded-[2px] border border-obo-hairline-control bg-[#161B20] px-5 py-2.5 font-mono text-xs font-medium tracking-[0.04em] text-[#EFECE6] transition-colors hover:border-obo-hairline-hover hover:bg-obo-surface-7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
              >
                {heroData.hero.secondaryCta.label}
              </a>
            </div>

            {/* Mandatory privacy and AI voice transparency disclosure */}
            <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.1em] text-[#A6B0B9]">
              {heroData.hero.transparencyLine}
            </p>
          </div>

          {/* RIGHT COLUMN: COASTAL KITCHEN FRAME + ACOUSTIC TELEMETRY */}
          <div className="flex flex-col justify-between lg:col-span-6">
            {/* Cinematic coastal kitchen frame */}
            <div className="p-5 sm:p-7 lg:p-8">
              <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#262C33] bg-obo-surface-deep">
                <img
                  src="/assets/images/kitchen-landline-hero.webp"
                  alt="Vintage black kitchen landline telephone beside a kraft cardboard box marked 8920 and 8921 overlooking a misty grey coastal ocean"
                  width={2336}
                  height={1752}
                  className="h-full w-full object-cover"
                />

                {/* Top-left instrument tag (interactive ring toggle) */}
                <button
                  type="button"
                  onClick={() => setIsRinging((r) => !r)}
                  aria-pressed={isRinging}
                  className="absolute left-3.5 top-3.5 inline-flex items-center gap-2.5 rounded-[2px] border border-obo-hairline-control bg-[#111417]/92 px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-[#C85A32]"
                >
                  <span
                    className={`inline-block h-2 w-2 rounded-none bg-[#C85A32] ${
                      isRinging ? "motion-safe:animate-pulse" : "opacity-40"
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {isRinging ? heroData.hero.stageTags.topLeft : heroData.hero.lineStandbyLabel}
                  </span>
                </button>

                {/* Bottom-right archival box index tag */}
                <div className="pointer-events-none absolute bottom-3.5 right-3.5 rounded-[2px] border border-obo-hairline-control bg-[#111417]/92 px-3 py-1.5 font-mono text-[11px] tracking-[0.06em] text-[#EFECE6]">
                  {heroData.hero.stageTags.bottomRight}
                </div>
              </div>
            </div>

            {/* Acoustic signal and telemetry strip */}
            <div className="border-t border-[#262C33] bg-[#13171B]/90">
              <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-7 lg:px-8">
                {/* 36 razor-sharp vertical 2px acoustic bars */}
                <div
                  className="flex h-9 items-center gap-[4px]"
                  role="img"
                  aria-label="Simulated landline acoustic signal meter"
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

                {/* State machine telemetry */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[#A6B0B9]">
                  <span>
                    TRUST: <strong className="text-[#EFECE6]">{chapter.trustDisplay}</strong>
                  </span>
                  <span aria-hidden="true" className="text-obo-hairline-separator">
                    |
                  </span>
                  <span>
                    MEMORY NODES:{" "}
                    <strong className="text-[#EFECE6]">{chapter.memoryNodesDisplay}</strong>
                  </span>
                  <span aria-hidden="true" className="text-obo-hairline-separator">
                    |
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#EFECE6]">
                    <Radio className="h-3 w-3 text-[#C85A32]" strokeWidth={1.75} aria-hidden="true" />
                    {heroData.hero.telemetryDefaults.lineStatus}
                  </span>
                </div>
              </div>

              {/* Active chapter cue and deterministic gate readout */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#262C33] px-5 py-3 text-xs sm:px-7 lg:px-8">
                <p className="italic text-obo-text-soft">&ldquo;{chapter.sampleCue}&rdquo;</p>
                <span className="font-mono text-[11px] text-[#A6B0B9]">
                  GATE: <code className="text-[#EFECE6]">{chapter.gate}</code>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* FLUSH BOTTOM 5-CALL ARCHITECTURAL CHAPTER RAIL */}
        <div
          aria-label="Five-call story arc chapters"
          role="group"
          className="grid grid-cols-2 gap-px border-t border-[#262C33] bg-[#262C33] sm:grid-cols-5"
        >
          {chapters.map((item, idx) => {
            const selected = idx === activeIndex;
            return (
              <button
                key={item.number}
                ref={(el) => {
                  railRefs.current[idx] = el;
                }}
                type="button"
                aria-pressed={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveIndex(idx)}
                onKeyDown={(e) => handleRailKeyDown(e, idx)}
                className={`group relative flex min-h-[54px] items-center justify-between px-4 py-3 text-left font-mono text-xs uppercase tracking-[0.1em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32] ${
                  idx === chapters.length - 1 ? "col-span-2 sm:col-span-1" : ""
                } ${
                  selected
                    ? "bg-[#161B20] text-[#EFECE6]"
                    : "bg-[#111417] text-[#A6B0B9] hover:bg-obo-surface-5 hover:text-[#EFECE6]"
                }`}
              >
                {/* Sharp 2px top terracotta active indicator */}
                {selected && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[2px] bg-[#C85A32]"
                  />
                )}
                <span>
                  <span className={selected ? "text-[#E8845E]" : "text-[#7C8792]"}>
                    {item.number}
                  </span>{" "}
                  {item.title}
                </span>
                <span className="hidden text-[10px] text-[#7C8792] xl:inline">
                  {item.interruptSensitivity.toUpperCase()}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default OffByOneHero;

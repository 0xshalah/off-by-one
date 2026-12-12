"use client";

import React, { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import data from "@/content/offbyone-landing.en.json";

/**
 * Section 03: #the-arc (trust trajectory chart + 5-call state machine + 3 terminal endings)
 * Sharp rectangular geometry, keyboard-interactive chapter selection.
 */
export function TheArcSection() {
  const section = data.theArc;
  const chapters = section.chapters;
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const chapterRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleChapterKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    const total = chapters.length;
    let next: number | null = null;

    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      next = (idx + 1) % total;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      next = (idx - 1 + total) % total;
    } else if (e.key === "Home") {
      next = 0;
    } else if (e.key === "End") {
      next = total - 1;
    }

    if (next === null) return;
    e.preventDefault();
    setSelectedIdx(next);
    chapterRefs.current[next]?.focus();
  };

  return (
    <section
      id="the-arc"
      aria-labelledby="the-arc-heading"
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
            id="the-arc-heading"
            className="mt-5 font-serif text-4xl font-normal leading-[1.06] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl lg:text-[58px]"
          >
            <span className="block">{section.headlineLine1}</span>
            <span className="block">
              {section.headlineLine2Prefix}
              <em className="italic text-[#C85A32]">{section.headlineLine2Italic}</em>
            </span>
          </h2>

          <p className="mt-4 max-w-[650px] font-display text-[15px] leading-[1.65] text-[#A6B0B9] sm:text-base">
            {section.subheadline}
          </p>
        </div>

        {/* Asymmetric split: left 8/12 trajectory and 5 calls | right 4/12 terminal endings */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left zone */}
          <div className="lg:col-span-8 lg:border-r lg:border-[#262C33]">
            <div className="border-b border-[#262C33] bg-[#13171B] px-6 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#EFECE6]">
              TRUST TRAJECTORY &amp; FIVE-CALL ARC
            </div>

            {/* Precision vector trust curve */}
            <div className="border-b border-[#262C33] bg-[#111417] p-4">
              <img
                src="/assets/svg/diagram-04-trust-trajectory.svg"
                alt="Trust trajectory stepping from 10 to 55 across Calls 01 to 04 and splitting into High Trust 80, Middle 55, and Low Trust 35"
                width={920}
                height={200}
                className="block h-auto w-full"
              />
            </div>

            {/* 5 interactive chapter cards */}
            <div
              aria-label="Five-call narrative arc chapters"
              role="group"
              className="grid grid-cols-1 gap-px bg-[#262C33] sm:grid-cols-2 lg:grid-cols-5"
            >
              {chapters.map((ch, idx) => {
                const active = idx === selectedIdx;
                return (
                  <button
                    key={ch.number}
                    ref={(el) => {
                      chapterRefs.current[idx] = el;
                    }}
                    type="button"
                    aria-pressed={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => setSelectedIdx(idx)}
                    onKeyDown={(e) => handleChapterKeyDown(e, idx)}
                    className={`relative flex flex-col justify-between p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32] ${
                      idx === chapters.length - 1 ? "sm:col-span-2 lg:col-span-1" : ""
                    } ${
                      active ? "bg-[#161B20]" : "bg-[#111417] hover:bg-obo-surface-4"
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-[2px] bg-[#C85A32]"
                      />
                    )}
                    <span className="block">
                      <span className="block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#EFECE6]">
                        <span className={active ? "text-[#E8845E]" : "text-[#7C8792]"}>
                          {ch.number}
                        </span>{" "}
                        / {ch.title}
                      </span>

                      {ch.badge ? (
                        <span className="mt-1.5 block font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#E8845E]">
                          [{ch.badge}]
                        </span>
                      ) : (
                        <span className="mt-1.5 block h-[14px]" aria-hidden="true" />
                      )}

                      <span className="mt-2 block font-mono text-[10px] text-[#A6B0B9]">
                        {ch.trustShift}
                      </span>

                      <span className="mt-2 block font-display text-sm font-semibold text-[#EFECE6]">
                        {ch.shortTitle}
                      </span>

                      <span className="mt-2 block font-display text-xs leading-[1.6] text-[#A6B0B9]">
                        {ch.description}
                      </span>
                    </span>

                    <span className="mt-4 block border-t border-[#262C33] pt-2.5 font-mono text-[9.5px] text-[#A6B0B9]">
                      GATE: <code className="text-obo-text-link">{ch.gate}</code>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right zone: Call 05 terminal endings */}
          <div className="flex flex-col border-t border-[#262C33] lg:col-span-4 lg:border-t-0">
            <div className="border-b border-[#262C33] bg-[#13171B] px-6 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#EFECE6]">
              CALL 05 // TERMINAL ENDINGS
            </div>

            <div className="flex flex-1 flex-col justify-center gap-4 p-6">
              {section.endings.map((ending) => (
                <article
                  key={ending.branch}
                  className={`border border-[#262C33] bg-obo-surface-4 p-5 ${
                    ending.highlighted ? "border-l-[3px] border-l-[#C85A32]" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.08em]">
                    <span className={ending.highlighted ? "text-[#E8845E]" : "text-[#A6B0B9]"}>
                      {ending.branch}
                    </span>
                    <span className="text-[#7C8792]">{ending.condition}</span>
                  </div>

                  <h3 className="mt-2.5 font-display text-base font-semibold text-[#EFECE6]">
                    {ending.title}
                  </h3>

                  <p className="mt-1.5 font-display text-xs leading-[1.6] text-[#A6B0B9]">
                    {ending.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>

        {/* Footer strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#262C33] bg-[#13171B] px-6 py-4 sm:px-10 lg:px-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#A6B0B9]">
            {section.footerMeta}
          </p>
          <a
            href={section.footerCta.href}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-[2px] border border-[#36404A] bg-[#161B20] px-4 font-mono text-xs text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-[#C85A32]"
          >
            <span>{section.footerCta.label}</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#C85A32]" strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}

export default TheArcSection;

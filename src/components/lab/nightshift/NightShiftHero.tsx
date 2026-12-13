"use client";

import React, { useRef, useState } from "react";
import data from "@/content/offbyone-landing.en.json";
import { StatusSquare } from "./ConsolePrimitives";

const SIGNAL_BARS = [
  22, 34, 58, 41, 76, 52, 30, 64, 88, 46, 72, 38, 54, 82, 60, 28, 44, 70, 92,
  50, 34, 62, 78, 42, 26, 56, 84, 48, 66, 36, 74, 58, 30, 52, 80, 44, 24,
  60, 72, 38,
];

/**
 * Console hero: one docking bay for the inbound call, one for the operator
 * readout. Channel selection mirrors the five-call arc and is keyboard driven.
 */
export function NightShiftHero() {
  const chapters = data.theArc.chapters;
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const channelRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const chapter = chapters[activeIndex];
  const activeBarCount = 12 + activeIndex * 5;

  const handleChannelKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const total = chapters.length;
    let next: number | null = null;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      next = (index + 1) % total;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      next = (index - 1 + total) % total;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = total - 1;
    }

    if (next === null) {
      return;
    }

    event.preventDefault();
    setActiveIndex(next);
    channelRefs.current[next]?.focus();
  };

  return (
    <section
      id="top"
      aria-labelledby="nightshift-heading"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto w-full max-w-[1440px] border-x border-[#262C33]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Editorial side */}
          <div className="flex flex-col justify-between p-5 sm:p-8 lg:col-span-7 lg:border-r lg:border-[#262C33] lg:p-10">
            <div>
              <p className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#A6B0B9]">
                <StatusSquare tone="live" />
                <span>
                  {chapter.callLabel} / {chapter.title}
                </span>
                <span aria-hidden="true" className="text-[#3C4650]">
                  /
                </span>
                <span className="text-[#D6D1C7]">VOICE-FIRST FICTION</span>
              </p>

              <h1 id="nightshift-heading" className="mt-5 text-[#EFECE6]">
                <span className="block font-mono text-[clamp(2.15rem,7.6vw,4.7rem)] font-semibold uppercase leading-[0.94] tracking-[-0.035em]">
                  An off-by-one misdial.
                </span>
                <span className="mt-2 block font-serif text-[clamp(1.85rem,6.7vw,4.15rem)] uppercase leading-[1.02] tracking-[-0.015em]">
                  A stranger who{" "}
                  <em className="italic text-[#E8845E]">remembers.</em>
                </span>
              </h1>

              <p className="mt-5 max-w-[560px] font-display text-[15px] leading-[1.7] text-[#B8C1CA]">
                {data.hero.subheadline}
              </p>

              <div className="mt-6 flex flex-wrap items-stretch gap-2.5">
                <a
                  href="/call"
                  className="inline-flex min-h-[46px] items-center gap-2 border border-[#C85A32] bg-[#B24822] px-5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#EFECE6] transition-colors hover:bg-[#E8845E] hover:text-[#111417] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8845E]"
                >
                  <span>Answer Call 01</span>
                  <span aria-hidden="true">-&gt;</span>
                </a>
                <a
                  href="/judge"
                  className="inline-flex min-h-[46px] items-center gap-2 border border-[#3C4650] bg-[#13171B] px-5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:text-[#E8845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                >
                  <span>Open Judge View</span>
                  <span aria-hidden="true" className="text-[#7C8792]">
                    -&gt;
                  </span>
                </a>
              </div>

              <p className="mt-5 font-mono text-[10px] uppercase leading-relaxed tracking-[0.1em] text-[#A6B0B9]">
                {data.hero.transparencyLine}
              </p>
            </div>

            <div className="mt-7 flex items-center gap-3 border-t border-[#262C33] pt-4">
              <img
                src="/assets/images/kitchen-landline-hero.webp"
                alt="Vintage black kitchen landline beside a kraft cardboard box marked 8920 and 8921, facing a misty coastal ocean"
                width={2336}
                height={1752}
                className="h-[56px] w-[84px] shrink-0 border border-[#3C4650] object-cover"
              />
              <div className="min-w-0">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#7C8792]">
                  Source frame / kitchen landline
                </p>
                <p className="mt-1 font-mono text-[10px] leading-relaxed text-[#A6B0B9]">
                  BOX #04: 8920 -&gt; 8921 (+1)
                </p>
              </div>
            </div>
          </div>

          {/* Receiver side */}
          <div className="border-t border-[#262C33] bg-[#13171B] lg:col-span-5 lg:border-t-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262C33] bg-[#1B2228] px-4 py-2.5">
              <p
                aria-live="polite"
                className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#EFECE6]"
              >
                <StatusSquare
                  tone="live"
                  className="motion-safe:animate-pulse"
                />
                {activeIndex > 0 ? "Outbound redial" : "Receiving call"} / CH{" "}
                {chapter.number}
              </p>
              <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#A6B0B9]">
                {activeIndex > 0 ? "Line outbound" : "Line inbound"}
              </p>
            </div>

            {/* Channel selector */}
            <div
              role="group"
              aria-label="Select a call channel"
              className="grid grid-cols-5 gap-px border-b border-[#262C33] bg-[#262C33]"
            >
              {chapters.map((item, index) => {
                const selected = index === activeIndex;
                return (
                  <button
                    key={item.number}
                    ref={(element) => {
                      channelRefs.current[index] = element;
                    }}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`Channel ${item.number}, ${item.title}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveIndex(index)}
                    onKeyDown={(event) => handleChannelKeyDown(event, index)}
                    className={`relative flex min-h-[48px] flex-col items-center justify-center px-1 py-1.5 font-mono transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#E8845E] ${
                      selected
                        ? "bg-[#1B2228] text-[#EFECE6]"
                        : "bg-[#13171B] text-[#7C8792] hover:bg-[#1B2228] hover:text-[#EFECE6]"
                    }`}
                  >
                    <span className="text-[8.5px] uppercase tracking-[0.16em]">
                      CH
                    </span>
                    <span className="mt-0.5 text-[13px] tabular-nums">
                      {item.number}
                    </span>
                    {selected ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-[2px] bg-[#C85A32]"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Signal strip */}
            <div className="border-b border-[#262C33] px-4 py-3">
              <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.12em] text-[#7C8792]">
                <span>Signal / 40 bars</span>
                <span className="tabular-nums">
                  {chapter.trustDisplay} trust
                </span>
              </div>
              <div
                role="img"
                aria-label={`Sample incoming signal meter for Call ${chapter.number}, ${chapter.title}`}
                className="mt-2 flex h-12 items-end gap-[3px]"
              >
                {SIGNAL_BARS.map((height, index) => (
                  <span
                    key={index}
                    style={{ height: `${height}%` }}
                    className={`block w-[3px] shrink-0 rounded-none ${
                      index < activeBarCount
                        ? "bg-[#C85A32]"
                        : "bg-[#3C4650]"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Chapter readout */}
            <dl className="grid grid-cols-2 gap-px bg-[#262C33]">
              <div className="bg-[#13171B] px-4 py-2.5">
                <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
                  Caller
                </dt>
                <dd className="mt-1 font-mono text-[11px] text-[#EFECE6]">
                  Mira Halvorsen
                </dd>
              </div>
              <div className="bg-[#13171B] px-4 py-2.5">
                <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
                  Trust
                </dt>
                <dd className="mt-1 font-mono text-[11px] tabular-nums text-[#EFECE6]">
                  {chapter.trustDisplay}
                </dd>
              </div>
              <div className="bg-[#13171B] px-4 py-2.5">
                <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
                  Memory
                </dt>
                <dd className="mt-1 font-mono text-[11px] tabular-nums text-[#EFECE6]">
                  {chapter.memoryNodesDisplay} nodes
                </dd>
              </div>
              <div className="bg-[#13171B] px-4 py-2.5">
                <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
                  Interrupt
                </dt>
                <dd className="mt-1 font-mono text-[11px] uppercase text-[#EFECE6]">
                  {chapter.interruptSensitivity}
                </dd>
              </div>
              <div className="col-span-2 bg-[#13171B] px-4 py-2.5">
                <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
                  Gate
                </dt>
                <dd className="mt-1 break-words font-mono text-[11px] text-[#D6D1C7]">
                  {chapter.gate}
                </dd>
              </div>
            </dl>

            <div className="px-4 py-4">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
                Opening line / Call {chapter.number}
              </p>
              <p className="mt-2 border-l-2 border-[#C85A32] pl-3 font-serif text-[17px] italic leading-snug text-[#EFECE6]">
                &ldquo;{chapter.sampleCue}&rdquo;
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#262C33] px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#7C8792]">
              <span>Sample board state</span>
              <span className="text-[#A6B0B9]">Not a live call</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default NightShiftHero;

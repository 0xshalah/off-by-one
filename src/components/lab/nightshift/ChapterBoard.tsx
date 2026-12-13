"use client";

import React, { useRef, useState } from "react";
import data from "@/content/offbyone-landing.en.json";
import { StatusSquare, type StatusTone } from "./ConsolePrimitives";

type ChannelStatus = "PASSED" | "PENDING" | "WAITING";

function statusTone(status: ChannelStatus): StatusTone {
  if (status === "PASSED") return "passed";
  if (status === "PENDING") return "pending";
  return "idle";
}

function statusText(status: ChannelStatus): string {
  if (status === "PASSED") return "text-[#D6D1C7]";
  if (status === "PENDING") return "text-[#E8845E]";
  return "text-[#7C8792]";
}

/**
 * Five channel rows. Selecting a channel previews its objective and opening
 * cue; earlier rows read PASSED, the current row PENDING, later rows WAITING.
 * The status is a board preview, not a claim about a real session.
 */
export function ChapterBoard() {
  const chapters = data.theArc.chapters;
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const chapter = chapters[selectedIndex];

  const statusFor = (index: number): ChannelStatus => {
    if (index < selectedIndex) return "PASSED";
    if (index === selectedIndex) return "PENDING";
    return "WAITING";
  };

  const handleRowKeyDown = (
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
    setSelectedIndex(next);
    rowRefs.current[next]?.focus();
  };

  return (
    <section
      id="channels"
      aria-labelledby="channels-heading"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto w-full max-w-[1440px] border-x border-[#262C33]">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262C33] px-5 py-6 sm:px-8 lg:px-10">
          <div>
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#A6B0B9]">
              03 // Channel board // Five calls
            </p>
            <h2
              id="channels-heading"
              className="mt-2 font-serif text-3xl leading-tight tracking-[-0.01em] text-[#EFECE6] sm:text-4xl"
            >
              Five channels, one memory.
            </h2>
          </div>
          <p className="max-w-[460px] font-display text-sm leading-relaxed text-[#A6B0B9]">
            Chapters advance only when a deterministic server gate is satisfied.
            Select a channel to read its objective and opening line.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Rows */}
          <div className="lg:col-span-7 lg:border-r lg:border-[#262C33]">
            <div className="flex items-center justify-between gap-2 border-b border-[#262C33] bg-[#13171B] px-4 py-2.5">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#EFECE6]">
                Channel bank / 01-05
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#7C8792]">
                Sample progress
              </span>
            </div>

            <div role="group" aria-label="Narrative chapters">
              {chapters.map((item, index) => {
                const selected = index === selectedIndex;
                const status = statusFor(index);

                return (
                  <button
                    key={item.number}
                    ref={(element) => {
                      rowRefs.current[index] = element;
                    }}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`Call ${item.number}, ${item.title}, ${status.toLowerCase()}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setSelectedIndex(index)}
                    onKeyDown={(event) => handleRowKeyDown(event, index)}
                    className={`relative block w-full border-b border-[#262C33] px-4 py-3 text-left transition-colors last:border-b-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#E8845E] ${
                      selected
                        ? "bg-[#1B2228]"
                        : "bg-[#111417] hover:bg-[#13171B]"
                    }`}
                  >
                    {selected ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 w-[2px] bg-[#C85A32]"
                      />
                    ) : null}

                    <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#EFECE6]">
                        <span
                          className={
                            selected ? "text-[#E8845E]" : "text-[#7C8792]"
                          }
                        >
                          {item.number}
                        </span>{" "}
                        / {item.title}
                      </span>
                      <span className="inline-flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.12em]">
                        <StatusSquare tone={statusTone(status)} />
                        <span className={statusText(status)}>{status}</span>
                      </span>
                    </span>

                    <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9.5px] text-[#A6B0B9]">
                      <span className="text-[#D6D1C7]">{item.shortTitle}</span>
                      <span aria-hidden="true" className="text-[#3C4650]">
                        /
                      </span>
                      <span>GATE {item.gate}</span>
                      <span aria-hidden="true" className="text-[#3C4650]">
                        /
                      </span>
                      <span className="tabular-nums">{item.trustShift}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4 border-t border-[#262C33] bg-[#13171B] px-4 py-2.5 font-mono text-[9px] uppercase tracking-[0.1em] text-[#7C8792]">
              <span className="inline-flex items-center gap-1.5">
                <StatusSquare tone="passed" /> Passed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <StatusSquare tone="pending" /> Pending
              </span>
              <span className="inline-flex items-center gap-1.5">
                <StatusSquare tone="idle" /> Waiting
              </span>
            </div>
          </div>

          {/* Detail */}
          <aside
            aria-label={`Call ${chapter.number} detail`}
            className="border-t border-[#262C33] bg-[#13171B] lg:col-span-5 lg:border-t-0"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#262C33] bg-[#1B2228] px-4 py-2.5">
              <h3 className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#EFECE6]">
                CH {chapter.number} detail
              </h3>
              <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#A6B0B9]">
                {chapter.callLabel}
              </span>
            </div>

            <div className="p-4 sm:p-5">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
                Objective
              </p>
              <p className="mt-2 font-display text-sm leading-[1.7] text-[#B8C1CA]">
                {chapter.description}
              </p>

              <p className="mt-5 font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
                Opening line
              </p>
              <blockquote className="mt-2 border-l-2 border-[#C85A32] pl-3 font-serif text-lg italic leading-snug text-[#EFECE6]">
                &ldquo;{chapter.sampleCue}&rdquo;
              </blockquote>

              <dl className="mt-5 grid grid-cols-2 gap-px bg-[#262C33]">
                <div className="bg-[#111417] px-3 py-2.5">
                  <dt className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#7C8792]">
                    Gate
                  </dt>
                  <dd className="mt-1 break-words font-mono text-[10px] text-[#D6D1C7]">
                    {chapter.gate}
                  </dd>
                </div>
                <div className="bg-[#111417] px-3 py-2.5">
                  <dt className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#7C8792]">
                    Trust shift
                  </dt>
                  <dd className="mt-1 font-mono text-[10px] tabular-nums text-[#EFECE6]">
                    {chapter.trustShift}
                  </dd>
                </div>
                <div className="bg-[#111417] px-3 py-2.5">
                  <dt className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#7C8792]">
                    Memory
                  </dt>
                  <dd className="mt-1 font-mono text-[10px] tabular-nums text-[#EFECE6]">
                    {chapter.memoryNodesDisplay} nodes
                  </dd>
                </div>
                <div className="bg-[#111417] px-3 py-2.5">
                  <dt className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-[#7C8792]">
                    Barge-in
                  </dt>
                  <dd className="mt-1 font-mono text-[10px] uppercase text-[#EFECE6]">
                    {chapter.interruptSensitivity}
                  </dd>
                </div>
              </dl>

              <a
                href="/call"
                className="mt-5 flex min-h-[40px] items-center justify-between gap-3 border border-[#3C4650] bg-[#111417] px-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:text-[#E8845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8845E]"
              >
                <span>Enter the line</span>
                <span aria-hidden="true">-&gt;</span>
              </a>
            </div>

            <p className="border-t border-[#262C33] px-4 py-2.5 font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-[#7C8792]">
              {data.theArc.footerMeta}
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}

export default ChapterBoard;

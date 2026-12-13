"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import landing from "@/content/offbyone-landing.en.json";

const SCENES = [
  "A wrong number read off a smudged box. She almost hangs up, then asks your first name.",
  "She redials on purpose and admits she knew. One concrete detail about you survives the night.",
  "A cryptic note from inside her father's desk. She wants an unfiltered read from a stranger.",
  "The buyer is at the front door. Tempo spikes and barge-in goes high. Do you open it?",
  "The tide chart, the mailbox, the buyer's letter. The count is already in.",
];

/**
 * Archive variant contact sheet.
 * Five sharp index cards and one selected-contact panel. The component is the
 * only interactive surface on the page: roving tabindex, arrow-key movement,
 * aria-pressed selection, and a polite live region for the updated panel.
 */
export function CallContactSheet() {
  const chapters = landing.theArc.chapters;
  const [selectedIndex, setSelectedIndex] = useState(0);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selected = chapters[selectedIndex];

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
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

    if (next === null) return;
    event.preventDefault();
    setSelectedIndex(next);
    cardRefs.current[next]?.focus();
  };

  return (
    <section
      id="calls"
      aria-labelledby="calls-heading"
      className="border-t border-[#D6D1C7] bg-[#EFECE6]"
    >
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          .obo-archive-swap {
            animation: obo-archive-swap 260ms cubic-bezier(0.23, 1, 0.32, 1) both;
          }
          @keyframes obo-archive-swap {
            from {
              opacity: 0;
              transform: translateY(6px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }
        }
      `}</style>

      <div className="mx-auto w-full max-w-[1320px] px-5 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-20">
        <div className="flex flex-col gap-5 border-b border-[#111417] pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#B24822]">
              02 / Contact sheet
            </p>
            <h2
              id="calls-heading"
              className="mt-3 font-serif text-[clamp(2.1rem,4.4vw,3.4rem)] leading-none tracking-[-0.02em] text-[#111417]"
            >
              The Five Calls
            </h2>
          </div>
          <p className="max-w-[36rem] font-display text-[14px] leading-[1.7] text-[#55616D]">
            A contact sheet of the whole story. Select a card to read the scene,
            the hard gate, and the trust it moves. Arrow keys move between
            contacts.
          </p>
        </div>

        <div
          role="group"
          aria-label="Five call contact sheet"
          className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
        >
          {chapters.map((chapter, index) => {
            const active = index === selectedIndex;

            return (
              <button
                key={chapter.number}
                ref={(element) => {
                  cardRefs.current[index] = element;
                }}
                type="button"
                aria-pressed={active}
                aria-controls="call-detail"
                tabIndex={active ? 0 : -1}
                onClick={() => setSelectedIndex(index)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                className={`relative flex h-full flex-col rounded-none border bg-[#EFECE6] p-4 text-left transition-colors motion-safe:duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B24822] ${
                  active
                    ? "border-[#111417]"
                    : "border-[#D6D1C7] hover:border-[#111417]"
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[3px] bg-[#C85A32]"
                  />
                )}

                <span className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-[#55616D]">
                  <span>Call {chapter.number}</span>
                  <span
                    aria-hidden="true"
                    className={`inline-block h-2 w-2 ${
                      active
                        ? "bg-[#B24822]"
                        : "border border-[#111417] bg-transparent"
                    }`}
                  />
                </span>

                <span className="mt-5 block font-serif text-[24px] leading-none tracking-[-0.01em] text-[#111417]">
                  {chapter.title}
                </span>

                <span className="mt-2.5 block font-display text-[12.5px] leading-[1.55] text-[#55616D]">
                  {SCENES[index]}
                </span>

                <span className="mt-auto block pt-5">
                  <span className="block border-t border-[#D6D1C7] pt-2.5 font-mono text-[9px] uppercase leading-[1.5] tracking-[0.06em] text-[#55616D]">
                    Gate
                    <code className="mt-0.5 block break-words font-mono text-[9.5px] normal-case tracking-normal text-[#111417]">
                      {chapter.gate}
                    </code>
                  </span>
                  <span className="mt-2 block font-mono text-[9px] uppercase leading-[1.5] tracking-[0.06em] text-[#B24822]">
                    {chapter.trustShift}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <p className="sr-only" aria-live="polite">
          {`Call ${selected.number}, ${selected.title}, selected. ${selected.shortTitle}.`}
        </p>

        <div id="call-detail" className="mt-5 border border-[#111417] bg-[#EFECE6]">
          <div className="h-[3px] bg-[#C85A32]" aria-hidden="true" />

          <div
            key={selected.number}
            className="obo-archive-swap grid gap-7 p-5 sm:p-7 lg:grid-cols-12 lg:gap-8"
          >
            <div className="lg:col-span-3 lg:border-r lg:border-[#D6D1C7] lg:pr-7">
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#55616D]">
                Selected contact
              </p>
              <p className="mt-3 font-serif text-[4.5rem] leading-[0.75] tracking-[-0.02em] text-[#111417]">
                {selected.number}
              </p>
              <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.12em] text-[#55616D]">
                {selected.callLabel}
              </p>
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.08em] text-[#B24822]">
                {selected.trustDisplay} trust
              </p>
              {selected.badge && (
                <p className="mt-4 inline-block border border-[#111417] px-2 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-[#111417]">
                  {selected.badge}
                </p>
              )}
            </div>

            <div className="min-w-0 lg:col-span-9">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#55616D]">
                <span className="text-[#B24822]">{selected.title}</span>
                {" / "}
                {selected.shortTitle}
              </p>
              <h3 className="mt-2 font-serif text-[clamp(1.8rem,3vw,2.5rem)] leading-none tracking-[-0.01em] text-[#111417]">
                {selected.shortTitle}
              </h3>
              <p className="mt-3 max-w-[64ch] font-display text-[14.5px] leading-[1.7] text-[#111417]">
                {selected.description}
              </p>

              <blockquote className="mt-5 border-l-2 border-[#C85A32] pl-4">
                <p className="font-serif text-[1.3rem] italic leading-[1.35] text-[#111417]">
                  &ldquo;{selected.sampleCue}&rdquo;
                </p>
              </blockquote>

              <dl className="mt-6 grid grid-cols-2 gap-px border border-[#D6D1C7] bg-[#D6D1C7] sm:grid-cols-4">
                <div className="bg-[#EFECE6] p-3">
                  <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#55616D]">
                    Gate
                  </dt>
                  <dd className="mt-1 break-words font-mono text-[10px] leading-[1.5] text-[#111417]">
                    {selected.gate}
                  </dd>
                </div>
                <div className="bg-[#EFECE6] p-3">
                  <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#55616D]">
                    Trust shift
                  </dt>
                  <dd className="mt-1 font-mono text-[10px] leading-[1.5] text-[#111417]">
                    {selected.trustShift}
                  </dd>
                </div>
                <div className="bg-[#EFECE6] p-3">
                  <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#55616D]">
                    Nodes
                  </dt>
                  <dd className="mt-1 font-mono text-[10px] leading-[1.5] text-[#111417]">
                    {selected.memoryNodesDisplay}
                  </dd>
                </div>
                <div className="bg-[#EFECE6] p-3">
                  <dt className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#55616D]">
                    Barge-in
                  </dt>
                  <dd className="mt-1 font-mono text-[10px] leading-[1.5] text-[#111417]">
                    {selected.interruptSensitivity} sensitivity
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default CallContactSheet;

"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { OffByOneLogo } from "@/components/OffByOneLogo";
import landing from "@/content/offbyone-landing.en.json";
import {
  TrustDial,
  type EndingKey,
  type EndingOption,
  type TrustZone,
} from "@/components/lab/onecall/TrustDial";

interface CallView {
  number: string;
  title: string;
  gate: string;
  trust: number;
  objective: string;
}

const OBJECTIVES = [
  "Stay on the line long enough for Mira to ask your first name.",
  "She redials on purpose. Give her one concrete fact worth keeping.",
  "She reads her father's note. Answer with an unfiltered opinion, not advice.",
  "The buyer is at the door. Calm her down, or let it escalate.",
  "Your trust and the facts you shared decide what happens to the house.",
] as const;

const CALL_TRUST = [10, 25, 40, 55, 0] as const;

const FINAL_TRUST: Record<EndingKey, number> = {
  high: 80,
  middle: 55,
  low: 35,
};

const FINAL_OBJECTIVES: Record<EndingKey, string> = {
  high: "Trust is high and the facts are held. Mira keeps the house.",
  middle: "Trust is mid-range, or facts are thin. She postpones the sale.",
  low: "Trust is low. She signs the papers and closes the door.",
};

const ENDING_OPTIONS: EndingOption[] = [
  {
    key: "high",
    label: "High",
    condition: "70+ & 3 FACTS",
    title: landing.theArc.endings[0].title,
    trust: FINAL_TRUST.high,
  },
  {
    key: "middle",
    label: "Middle",
    condition: "40-69 OR <3 FACTS",
    title: landing.theArc.endings[1].title,
    trust: FINAL_TRUST.middle,
  },
  {
    key: "low",
    label: "Low",
    condition: "< 40",
    title: landing.theArc.endings[2].title,
    trust: FINAL_TRUST.low,
  },
];

const CALL_VIEW: CallView[] = landing.theArc.chapters.map((chapter, index) => ({
  number: chapter.number,
  title: chapter.title,
  gate: chapter.gate,
  trust: CALL_TRUST[index],
  objective: OBJECTIVES[index],
}));

function trustZone(value: number): TrustZone {
  if (value >= 70) {
    return "HIGH";
  }
  if (value >= 40) {
    return "MIDDLE";
  }
  return "LOW";
}

export default function OneCallPoster() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [activeEnding, setActiveEnding] = useState<EndingKey>("high");
  const filmstripRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const total = CALL_VIEW.length;
  const isFinalCall = activeIndex === total - 1;
  const activeCall = CALL_VIEW[activeIndex];
  const dialValue = isFinalCall ? FINAL_TRUST[activeEnding] : activeCall.trust;
  const zone = trustZone(dialValue);
  const objective = isFinalCall
    ? FINAL_OBJECTIVES[activeEnding]
    : activeCall.objective;

  const selectEnding = (key: EndingKey) => {
    setActiveEnding(key);
    setActiveIndex(total - 1);
  };

  const handleFilmstripKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let target: number | null = null;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      target = (index + 1) % total;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      target = (index - 1 + total) % total;
    } else if (event.key === "Home") {
      target = 0;
    } else if (event.key === "End") {
      target = total - 1;
    }

    if (target === null) {
      return;
    }

    event.preventDefault();
    setActiveIndex(target);
    filmstripRefs.current[target]?.focus();
  };

  return (
    <div className="min-h-screen bg-[#111417] text-[#EFECE6]">
      <a
        href="#poster-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:border focus:border-[#C85A32] focus:bg-[#111417] focus:px-4 focus:py-2 focus:font-mono focus:text-[11px] focus:uppercase focus:tracking-[0.12em] focus:text-[#EFECE6]"
      >
        Skip to poster
      </a>

      <header className="border-b border-[#262C33] bg-[#111417]">
        <div className="mx-auto flex h-14 max-w-[1680px] items-center justify-between gap-6 border-x border-[#262C33] px-4 pr-24 sm:pl-6 sm:pr-28 lg:pl-10 lg:pr-28">
          <a
            href="/"
            aria-label="Off by One home"
            className="inline-flex shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
          >
            <OffByOneLogo variant="compact" theme="dark" size={26} />
          </a>

          <p className="hidden font-mono text-[9px] uppercase tracking-[0.24em] text-[#A6B0B9] lg:block">
            Serialized real-time voice fiction
          </p>

          <p className="hidden font-mono text-[9px] uppercase tracking-[0.16em] text-[#7C8792] sm:block">
            Twilio Voice AI Hackathon / Track 2
          </p>
        </div>
      </header>

      <a
        href="/lab"
        aria-label="Back to the UI Lab"
        className="fixed right-3 top-3 z-50 inline-flex h-9 items-center border border-[#3C4650] bg-[#111417] px-3 font-mono text-[9px] uppercase tracking-[0.16em] text-[#A6B0B9] transition-colors hover:border-[#C85A32] hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
      >
        Lab / D
      </a>

      <main id="poster-main" className="mx-auto max-w-[1680px] border-x border-[#262C33]">
        <section
          aria-labelledby="poster-heading"
          className="grid grid-cols-1 lg:min-h-[calc(100vh_-_11.5rem)] lg:grid-cols-12"
        >
          <div className="flex flex-col justify-between gap-8 border-b border-[#262C33] px-5 py-8 sm:px-8 sm:py-10 lg:col-span-8 lg:border-b-0 lg:border-r lg:px-10 lg:py-7 xl:px-14">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-[#262C33] pb-3">
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-[#E8845E]">
                  Call {activeCall.number} / {activeCall.title}
                </p>
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
                  Mira Halvorsen, 41 / Archivist
                </p>
              </div>

              <h1
                id="poster-heading"
                className="mt-6 font-serif text-[clamp(2.55rem,6vw,7rem)] font-normal leading-[0.9] tracking-[-0.035em] text-[#EFECE6]"
              >
                <span className="block">An off-by-one</span>
                <span className="block">misdial.</span>
                <span className="block pt-1">A stranger who</span>
                <span className="block italic text-[#E8845E]">remembers.</span>
              </h1>

              <p className="mt-5 max-w-[640px] font-display text-[14px] leading-[1.55] text-[#B8C1CA] sm:text-[15px]">
                Mira Halvorsen, 41, an archivist clearing her late father&apos;s
                house in a cold coastal town, dials one digit off yours. Calls two
                through five are deliberate.
              </p>

              <p className="mt-5 max-w-[700px] border-l border-[#3C4650] pl-3 font-mono text-[10px] uppercase leading-[1.6] tracking-[0.06em] text-[#A6B0B9]">
                AI voice experience | live transcript enabled | no audio stored |
                text TTL 30 days | no accounts
              </p>
            </div>

            <div>
              <div
                aria-live="polite"
                className="border-y border-[#262C33] py-3"
              >
                <div className="flex items-start gap-4">
                  <span className="mt-[3px] shrink-0 font-mono text-[9px] uppercase tracking-[0.16em] text-[#7C8792]">
                    Objective
                  </span>
                  <p className="font-display text-[13px] leading-[1.45] text-[#EFECE6] sm:text-sm">
                    {objective}
                    <span className="sr-only">
                      {" "}
                      Trust {dialValue} of 100, {zone.toLowerCase()} zone.
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                <a
                  href="/call"
                  className="inline-flex min-h-[56px] w-full max-w-[360px] items-center justify-between gap-6 bg-[#B24822] px-5 py-3 text-[#EFECE6] transition-colors hover:bg-[#E8845E] hover:text-[#111417] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EFECE6] sm:w-auto sm:min-w-[300px]"
                >
                  <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em]">
                    Answer Call 01
                  </span>
                  <span aria-hidden="true" className="font-mono text-sm">
                    -&gt;
                  </span>
                </a>

                <a
                  href="/judge"
                  className="inline-flex min-h-[44px] items-center font-mono text-[10px] uppercase tracking-[0.14em] text-[#A6B0B9] underline decoration-[#7C8792] decoration-1 underline-offset-4 transition-colors hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
                >
                  Judge view
                </a>
              </div>
            </div>
          </div>

          <div className="flex flex-col lg:col-span-4">
            <div className="flex flex-col p-3 sm:p-4 lg:flex-1">
              <div className="relative aspect-[4/3] max-h-[360px] w-full overflow-hidden border border-[#262C33] bg-[#111417] sm:aspect-[16/9] lg:aspect-auto lg:max-h-none lg:min-h-[220px] lg:flex-1">
                <img
                  src="/assets/images/kitchen-landline-hero.webp"
                  alt="Vintage black kitchen landline telephone beside a kraft cardboard box marked 8920 and 8921 overlooking a misty grey coastal ocean"
                  width={2336}
                  height={1752}
                  className="absolute inset-0 h-full w-full object-cover"
                />

                <div className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-2 border border-[#2E363E] bg-[#111417] px-2 py-1 font-mono text-[8px] uppercase tracking-[0.14em] text-[#EFECE6]">
                  <span
                    aria-hidden="true"
                    className="inline-block h-1.5 w-1.5 bg-[#C85A32]"
                  />
                  <span>Incoming / kitchen landline</span>
                </div>

                <div className="pointer-events-none absolute bottom-3 right-3 border border-[#2E363E] bg-[#111417] px-2 py-1 font-mono text-[8px] uppercase tracking-[0.1em] text-[#EFECE6]">
                  Box #04 / 8920 -&gt; 8921 (+1)
                </div>
              </div>
            </div>

            <TrustDial
              value={dialValue}
              zone={zone}
              callLabel={`Call ${activeCall.number} / ${activeCall.title}`}
              endings={ENDING_OPTIONS}
              activeEnding={activeEnding}
              onSelectEnding={selectEnding}
            />
          </div>
        </section>

        <section aria-labelledby="filmstrip-heading" className="border-t border-[#262C33]">
          <h2 id="filmstrip-heading" className="sr-only">
            Five calls
          </h2>

          <div
            role="group"
            aria-label="Select one of the five calls"
            className="grid grid-cols-2 gap-px bg-[#262C33] sm:grid-cols-5"
          >
            {CALL_VIEW.map((call, index) => {
              const selected = index === activeIndex;
              return (
                <button
                  key={call.number}
                  ref={(element) => {
                    filmstripRefs.current[index] = element;
                  }}
                  type="button"
                  aria-pressed={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveIndex(index)}
                  onKeyDown={(event) => handleFilmstripKeyDown(event, index)}
                  className={`relative flex min-h-[82px] flex-col justify-between px-3 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32] sm:min-h-[88px] sm:px-4 ${
                    index === total - 1 ? "col-span-2 sm:col-span-1" : ""
                  } ${
                    selected
                      ? "bg-[#13171B]"
                      : "bg-[#111417] hover:bg-[#13171B]"
                  }`}
                >
                  {selected ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-[2px] bg-[#C85A32]"
                    />
                  ) : null}

                  <span className="flex w-full items-baseline justify-between gap-3">
                    <span
                      className={`font-serif text-[22px] leading-none ${
                        selected ? "text-[#E8845E]" : "text-[#A6B0B9]"
                      }`}
                    >
                      {call.number}
                    </span>
                    <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-[#7C8792]">
                      {selected ? "On air" : "Call"}
                    </span>
                  </span>

                  <span className="mt-2 block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#EFECE6]">
                    {call.title}
                  </span>

                  <span className="mt-1 block break-words font-mono text-[9px] leading-[1.3] text-[#7C8792]">
                    {call.gate}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#262C33] bg-[#111417]">
        <div className="mx-auto flex max-w-[1680px] flex-col gap-2 border-x border-[#262C33] px-4 py-1.5 font-mono text-[8.5px] uppercase tracking-[0.16em] text-[#7C8792] sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-10">
          <p>MIT license / Twilio Voice AI Hackathon</p>
          <p>Track 2: The Voice-First NPC / Static preview</p>
          <a
            href="/lab"
            className="inline-flex min-h-[24px] w-fit items-center border border-[#3C4650] px-2 py-0.5 text-[#A6B0B9] transition-colors hover:border-[#C85A32] hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
          >
            UI Lab / Variant D
          </a>
        </div>
      </footer>
    </div>
  );
}

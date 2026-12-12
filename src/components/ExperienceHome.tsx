"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, Phone, Radio } from "lucide-react";
import { OffByOneLogo } from "@/components/OffByOneLogo";
import JudgePanel from "@/components/JudgePanel";

type InterruptSensitivity = "low" | "medium" | "high";

interface ChapterCue {
  number: string;
  title: string;
  trust: string;
  nodes: string;
  sensitivity: InterruptSensitivity;
  gate: string;
  sampleCue: string;
}

const CHAPTER_CUES: ChapterCue[] = [
  {
    number: "01",
    title: "SUSPICION",
    trust: "10",
    nodes: "00",
    sensitivity: "low",
    gate: "caller_name != null",
    sampleCue: "Wait. You are not Martin from the probate office, are you?",
  },
  {
    number: "02",
    title: "CURIOSITY",
    trust: "25",
    nodes: "01",
    sensitivity: "low",
    gate: "fact_count >= 1",
    sampleCue:
      "You were just the first person all week who did not ask what the house is worth.",
  },
  {
    number: "03",
    title: "THE FAVOR",
    trust: "40",
    nodes: "03",
    sensitivity: "low",
    gate: "opinion_captured == true",
    sampleCue:
      "I need an answer from someone who does not stand to inherit the floorboards.",
  },
  {
    number: "04",
    title: "TROUBLE",
    trust: "55",
    nodes: "04",
    sensitivity: "high",
    gate: "calmed || escalated",
    sampleCue: "Hold on, he is knocking again. Tell me straight, do I open the door?",
  },
  {
    number: "05",
    title: "RESOLUTION",
    trust: "78",
    nodes: "05",
    sensitivity: "low",
    gate: "ending_delivered == true",
    sampleCue:
      "Before I take his name off the mailbox, I wanted to tell the one person who listened.",
  },
];

const TELEMETRY_BARS = [
  18, 32, 46, 22, 58, 36, 68, 30, 48, 24, 42, 20, 34, 54, 72, 38, 28, 36,
  22, 16, 20, 26, 32, 22, 16, 22, 30, 20, 16, 26, 38, 24, 18, 22, 28, 18,
];

interface ExperienceHomeProps {
  judgeMode?: boolean;
}

export default function ExperienceHome({ judgeMode = false }: ExperienceHomeProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const railRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const chapter = CHAPTER_CUES[activeIndex];

  const selectChapter = (index: number) => {
    const total = CHAPTER_CUES.length;
    const next = (index + total) % total;
    setActiveIndex(next);
  };

  const handleRailKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const total = CHAPTER_CUES.length;
    let target: number | null = null;

    if (event.key === "ArrowRight") {
      target = (index + 1) % total;
    } else if (event.key === "ArrowLeft") {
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
    selectChapter(target);
    railRefs.current[target]?.focus();
  };

  return (
    <div className="min-h-screen bg-[#111417] text-[#EFECE6]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:border focus:border-[#C85A32] focus:bg-[#111417] focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:uppercase focus:tracking-[0.1em] focus:text-[#EFECE6]"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-[#262C33] bg-[#111417]/92 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <a
            href="/"
            className="inline-flex shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
            aria-label="Off by One home"
          >
            <OffByOneLogo variant="compact" theme="dark" size={30} />
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            <a
              href="/about"
              className="text-sm text-[#A6B0B9] transition-colors hover:text-[#EFECE6]"
            >
              About
            </a>
            <a
              href="/about#the-arc"
              className="text-sm text-[#A6B0B9] transition-colors hover:text-[#EFECE6]"
            >
              The Arc
            </a>
            <a
              href="/?judge=1"
              aria-current={judgeMode ? "page" : undefined}
              className={`text-sm transition-colors hover:text-[#EFECE6] ${
                judgeMode ? "text-[#E8845E]" : "text-[#A6B0B9]"
              }`}
            >
              Judge View
            </a>
          </nav>

          <a
            href="/call?mode=pstn"
            className="inline-flex min-h-[40px] items-center gap-2 border border-[#262C33] px-3 text-xs font-medium tracking-wide text-[#EFECE6] transition-colors hover:border-[#55616D] hover:bg-[#161B20]"
          >
            <Phone className="h-3.5 w-3.5 text-[#A6B0B9]" strokeWidth={1.75} aria-hidden="true" />
            <span>Call by Phone</span>
          </a>
        </div>
      </header>

      <main
        id="main-content"
        className="obo-hairline-grid mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1360px] flex-col border-x border-[#262C33]"
      >
        <div className="grid flex-1 grid-cols-1 lg:grid-cols-12">
          <section className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-6 lg:border-r lg:border-[#262C33] lg:px-12 lg:py-10">
            <p className="border-l-2 border-[#C85A32] pl-3 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#A6B0B9]">
              CALL {chapter.number} OF 05 / {chapter.title} / VOICE-FIRST FICTION
            </p>

            <h1 className="mt-5 font-serif text-5xl font-normal leading-[1.04] tracking-[-0.02em] text-[#EFECE6] sm:text-6xl xl:text-[66px]">
              <span className="block">An off-by-one misdial.</span>
              <span className="block">
                A stranger who <em className="italic text-[#C85A32]">remembers.</em>
              </span>
            </h1>

            <p className="mt-5 max-w-[520px] font-display text-[15px] leading-[1.65] text-obo-text-soft sm:text-base">
              Mira Halvorsen read a smudged number off her late father&rsquo;s
              cardboard box, one digit off yours. Five real-time landline calls,
              one persistent memory graph, and three endings shaped by what you
              share.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="/call"
                className="inline-flex min-h-[46px] items-center gap-2.5 bg-obo-terracotta-aa px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-obo-terracotta-soft hover:text-obo-obsidian focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EFECE6]"
              >
                <span>Pick Up - Off by One</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </a>

              <a
                href="/call?mode=browser"
                className="inline-flex min-h-[46px] items-center border border-obo-hairline-control bg-[#161B20] px-5 py-2.5 font-mono text-xs font-medium tracking-[0.04em] text-[#EFECE6] transition-colors hover:border-[#55616D] hover:bg-obo-surface-7"
              >
                Dial via Browser
              </a>
            </div>

            <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.1em] text-[#7C8792]">
              AI VOICE EXPERIENCE | LIVE TRANSCRIPT ENABLED | NO AUDIO STORED
            </p>
          </section>

          <section className="flex flex-col justify-between lg:col-span-6">
            <div className="p-5 sm:p-7 lg:p-8">
              <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#262C33] bg-obo-surface-deep">
                <img
                  src="/assets/images/kitchen-landline-hero.webp"
                  alt="Vintage black kitchen landline beside a cardboard box marked 8920 and 8921 in a grey coastal house"
                  className="h-full w-full object-cover"
                />

                <div className="pointer-events-none absolute left-3.5 top-3.5 inline-flex items-center gap-2.5 border border-obo-hairline-control bg-[#111417]/92 px-3 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#EFECE6]">
                  <span className="inline-block h-2 w-2 bg-[#C85A32]" aria-hidden="true" />
                  <span>INCOMING / KITCHEN LANDLINE</span>
                </div>

                <div className="pointer-events-none absolute bottom-3.5 right-3.5 border border-obo-hairline-control bg-[#111417]/92 px-3 py-1.5 font-mono text-[11px] tracking-[0.06em] text-[#EFECE6]">
                  BOX #04: 8920 -&gt; 8921 (+1)
                </div>
              </div>
            </div>

            <div className="border-t border-[#262C33] bg-[#13171B]/90">
              <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-7 lg:px-8">
                <div
                  className="flex h-9 items-end gap-[4px]"
                  role="img"
                  aria-label="Static landline signal sample"
                >
                  {TELEMETRY_BARS.map((height, index) => (
                    <span
                      key={index}
                      style={{ height: `${height}%` }}
                      className={`block w-[2px] ${
                        index < 18 ? "bg-[#C85A32]" : "bg-[#55616D]/75"
                      }`}
                    />
                  ))}
                </div>

                <div
                  aria-live="polite"
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[#A6B0B9]"
                >
                  <span>
                    TRUST: <strong className="text-[#EFECE6]">{chapter.trust}/100</strong>
                  </span>
                  <span aria-hidden="true" className="text-obo-hairline-separator">|</span>
                  <span>
                    MEMORY NODES:{" "}
                    <strong className="text-[#EFECE6]">{chapter.nodes}</strong>
                  </span>
                  <span aria-hidden="true" className="text-obo-hairline-separator">|</span>
                  <span className="inline-flex items-center gap-1.5 text-[#EFECE6]">
                    <Radio className="h-3 w-3 text-[#C85A32]" strokeWidth={1.75} aria-hidden="true" />
                    LIVE
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#262C33] px-5 py-3 text-xs sm:px-7 lg:px-8">
                <p className="italic text-obo-text-soft">&ldquo;{chapter.sampleCue}&rdquo;</p>
                <span className="font-mono text-[11px] text-[#7C8792]">
                  GATE: <code className="text-[#EFECE6]">{chapter.gate}</code>
                </span>
              </div>
            </div>
          </section>
        </div>

        <div
          role="group"
          aria-label="Five-call chapter rail"
          className="grid grid-cols-2 border-t border-[#262C33] sm:grid-cols-5"
        >
          {CHAPTER_CUES.map((item, index) => {
            const selected = index === activeIndex;
            return (
              <button
                key={item.number}
                ref={(element) => {
                  railRefs.current[index] = element;
                }}
                type="button"
                aria-pressed={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => selectChapter(index)}
                onKeyDown={(event) => handleRailKeyDown(event, index)}
                className={`group relative flex min-h-[54px] items-center justify-between gap-2 border-b border-r border-[#262C33] px-4 py-3 text-left font-mono text-xs uppercase tracking-[0.1em] transition-colors last:border-r-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32] sm:border-b-0 ${
                  index === CHAPTER_CUES.length - 1 ? "col-span-2 sm:col-span-1" : ""
                } ${
                  selected
                    ? "bg-[#161B20] text-[#EFECE6]"
                    : "bg-[#111417] text-[#7C8792] hover:bg-obo-surface-5 hover:text-[#EFECE6]"
                }`}
              >
                {selected ? (
                  <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#C85A32]" />
                ) : null}
                <span>
                  <span className={selected ? "text-[#E8845E]" : "text-obo-text-muted"}>
                    {item.number}
                  </span>{" "}
                  {item.title}
                </span>
                <span className="text-[10px] text-obo-text-muted">
                  {item.sensitivity}
                </span>
              </button>
            );
          })}
        </div>

        {judgeMode ? (
          <div className="border-t border-[#262C33]">
            <JudgePanel />
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#262C33] px-4 py-3 font-mono text-[11px] uppercase tracking-[0.1em] text-[#7C8792] sm:px-6 lg:px-8">
          <span>CLIENT:WEB_UUID | NO AUDIO STORED | 30-DAY TRANSCRIPT TTL</span>
          <a
            href="/about"
            className="text-[#EFECE6] underline decoration-[#3C4650] underline-offset-4 transition-colors hover:text-[#E8845E]"
          >
            Full landing page
          </a>
        </div>
      </main>
    </div>
  );
}

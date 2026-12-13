"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import arcData from "@/content/offbyone-landing.en.json";

const SECTION = arcData.theArc;
const CHAPTERS = SECTION.chapters;

const POINT_X = [64, 160, 256, 352] as const;
const POINT_TRUST = [10, 25, 40, 55] as const;
const BRANCHES = [
  { trust: 80, fill: "#C85A32", labelFill: "#E8845E" },
  { trust: 55, fill: "#EFECE6", labelFill: "#EFECE6" },
  { trust: 35, fill: "#7C8792", labelFill: "#A6B0B9" },
] as const;

function trustY(trust: number): number {
  return 170 - trust * 1.3;
}

interface TrustTrajectoryProps {
  selectedIndex: number;
}

function TrustTrajectory({ selectedIndex }: TrustTrajectoryProps) {
  const chapter = CHAPTERS[selectedIndex];
  const isBranch = selectedIndex === 4;
  const activeIndex = Math.min(selectedIndex, 3);

  const basePath = POINT_TRUST.map(
    (trust, index) =>
      `${index === 0 ? "M" : "L"} ${POINT_X[index]} ${trustY(trust)}`,
  ).join(" ");

  const activePath = POINT_TRUST.slice(0, activeIndex + 1)
    .map(
      (trust, index) =>
        `${index === 0 ? "M" : "L"} ${POINT_X[index]} ${trustY(trust)}`,
    )
    .join(" ");

  const guideX = isBranch ? 550 : POINT_X[activeIndex];

  const ariaLabel = isBranch
    ? "Trust trajectory at Call 05, the final branch: high trust ends at 80, middle trust at 55, and low trust at 35, after stepping through 10, 25, 40 and 55."
    : `Trust trajectory with ${chapter.callLabel} highlighted at trust ${POINT_TRUST[activeIndex]} of 100. The path steps through 10, 25, 40 and 55, then branches to 80 high trust, 55 middle trust and 35 low trust.`;

  return (
    <svg
      viewBox="0 0 620 200"
      role="img"
      aria-label={ariaLabel}
      className="block h-auto w-full"
    >
      <title>{ariaLabel}</title>

      {[0, 25, 50, 75, 100].map((trust) => (
        <line
          key={trust}
          x1="44"
          y1={trustY(trust)}
          x2="600"
          y2={trustY(trust)}
          stroke="#262C33"
          strokeWidth="1"
        />
      ))}

      <line
        x1={guideX}
        y1="40"
        x2={guideX}
        y2="170"
        stroke="#C85A32"
        strokeOpacity="0.28"
        strokeWidth="1"
        strokeDasharray="2 4"
      />

      <path d={basePath} fill="none" stroke="#3C4650" strokeWidth="2" />

      {activeIndex > 0 || isBranch ? (
        <path
          d={activePath}
          fill="none"
          stroke="#C85A32"
          strokeWidth="2.5"
        />
      ) : null}

      {BRANCHES.map((branch) => (
        <line
          key={branch.trust}
          x1={POINT_X[3]}
          y1={trustY(POINT_TRUST[3])}
          x2="550"
          y2={trustY(branch.trust)}
          stroke={isBranch ? branch.fill : "#3C4650"}
          strokeWidth={isBranch ? 2 : 1}
          strokeDasharray="3 5"
        />
      ))}

      {POINT_TRUST.map((trust, index) => {
        const active = !isBranch && index === activeIndex;
        return (
          <g key={trust}>
            <rect
              x={POINT_X[index] - 4.5}
              y={trustY(trust) - 4.5}
              width="9"
              height="9"
              fill={active ? "#C85A32" : "#111417"}
              stroke={active ? "#C85A32" : "#A6B0B9"}
              strokeWidth="1.5"
            />
            <text
              x={POINT_X[index]}
              y={trustY(trust) - 16}
              textAnchor="middle"
              className="font-mono"
              fontSize="14"
              fill={active ? "#E8845E" : "#A6B0B9"}
            >
              {trust}
            </text>
            <text
              x={POINT_X[index]}
              y="190"
              textAnchor="middle"
              className="font-mono"
              fontSize="11.5"
              letterSpacing="1.5"
              fill={active ? "#E8845E" : "#7C8792"}
            >
              {`0${index + 1}`}
            </text>
          </g>
        );
      })}

      <text
        x="520"
        y="190"
        textAnchor="middle"
        className="font-mono"
        fontSize="11.5"
        letterSpacing="1.5"
        fill={isBranch ? "#E8845E" : "#7C8792"}
      >
        05
      </text>

      {BRANCHES.map((branch) => (
        <g key={`branch-${branch.trust}`}>
          <rect
            x="545.5"
            y={trustY(branch.trust) - 4.5}
            width="9"
            height="9"
            fill={isBranch ? branch.fill : "#111417"}
            stroke={isBranch ? branch.fill : "#A6B0B9"}
            strokeWidth="1.5"
          />
          <text
            x="562"
            y={trustY(branch.trust) + 5}
            className="font-mono"
            fontSize="14"
            fill={isBranch ? branch.labelFill : "#7C8792"}
          >
            {branch.trust}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function ChapterAtlas() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const railRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const chapter = CHAPTERS[selectedIndex];

  const handleRailKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const total = CHAPTERS.length;
    let next: number | null = null;

    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      next = (index + 1) % total;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      next = (index - 1 + total) % total;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = total - 1;
    }

    if (next === null) return;
    event.preventDefault();
    setSelectedIndex(next);
    railRefs.current[next]?.focus();
  };

  return (
    <section
      id="calls"
      aria-labelledby="calls-heading"
      className="border-b border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto max-w-[1360px] border-x border-[#262C33]">
        <div className="border-b border-[#262C33] px-4 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-14">
          <p className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#A6B0B9]">
            <span className="inline-block h-1.5 w-1.5 bg-[#C85A32]" aria-hidden="true" />
            02 / The Five Calls
          </p>
          <h2
            id="calls-heading"
            className="mt-4 font-serif text-4xl font-normal leading-[1.02] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl lg:text-[58px]"
          >
            <span className="block">Five calls.</span>
            <span className="block">
              One <em className="italic text-[#C85A32]">memory.</em>
            </span>
          </h2>
          <p className="mt-4 max-w-[64ch] font-display text-[15px] leading-[1.7] text-[#B8C1CA] sm:text-base">
            {SECTION.subheadline}
          </p>
        </div>

        <div className="border-b border-[#262C33] bg-[#13171B] px-4 py-5 sm:px-8 sm:py-6">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#7C8792]">
            <span>Trust trajectory / Calls 01 to 05</span>
            <span className="text-[#D6D1C7]">{chapter.trustShift}</span>
          </div>
          <div className="mx-auto mt-3 w-full max-w-[820px]">
            <TrustTrajectory selectedIndex={selectedIndex} />
          </div>
          <p className="mt-2 text-center font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
            Square marker = selected chapter / dashed line = final branch
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-4 lg:border-r lg:border-[#262C33]">
            <div className="border-b border-[#262C33] px-4 py-3 font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#7C8792] sm:px-6">
              Select a chapter / use arrow keys
            </div>
            <div role="group" aria-label="Five-call chapter selector">
              {CHAPTERS.map((item, index) => {
                const active = index === selectedIndex;
                return (
                  <button
                    key={item.number}
                    ref={(element) => {
                      railRefs.current[index] = element;
                    }}
                    type="button"
                    aria-pressed={active}
                    aria-controls="chapter-panel"
                    tabIndex={active ? 0 : -1}
                    onClick={() => setSelectedIndex(index)}
                    onKeyDown={(event) => handleRailKeyDown(event, index)}
                    className={`group relative flex w-full items-start justify-between gap-3 border-b border-[#262C33] px-4 py-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32] sm:px-6 ${
                      active
                        ? "bg-[#1B2228]"
                        : "bg-[#111417] hover:bg-[#13171B]"
                    }`}
                  >
                    {active ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 w-[2px] bg-[#C85A32]"
                      />
                    ) : null}
                    <span className="flex min-w-0 items-baseline gap-3">
                      <span
                        className={`font-mono text-[10px] tracking-[0.1em] ${
                          active ? "text-[#E8845E]" : "text-[#7C8792]"
                        }`}
                      >
                        {item.number}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-display text-sm font-semibold text-[#EFECE6]">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#A6B0B9]">
                          {item.shortTitle}
                        </span>
                      </span>
                    </span>
                    <span
                      className={`shrink-0 font-mono text-[10px] ${
                        active ? "text-[#D6D1C7]" : "text-[#7C8792]"
                      }`}
                    >
                      {item.trustDisplay}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-8">
            <div
              id="chapter-panel"
              className="relative min-h-[520px] px-4 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10"
            >
              <p className="sr-only" aria-live="polite">
                {`${chapter.callLabel}. ${chapter.title}. ${chapter.trustShift}. Hard gate: ${chapter.gate}.`}
              </p>

              <span aria-hidden="true" className="pointer-events-none absolute right-4 top-2 select-none font-serif text-[72px] leading-none text-[#1B2228] sm:right-8 sm:top-3 sm:text-[112px]">
                {chapter.number}
              </span>

              <div className="relative flex flex-wrap items-center justify-between gap-3 font-mono text-[9.5px] uppercase tracking-[0.16em]">
                <span className="inline-flex items-center gap-2 text-[#A6B0B9]">
                  <span className="inline-block h-1.5 w-1.5 bg-[#C85A32]" aria-hidden="true" />
                  {chapter.callLabel}
                </span>
                {chapter.badge ? (
                  <span className="border border-[#2E363E] px-2 py-1 text-[#E8845E]">
                    {chapter.badge}
                  </span>
                ) : (
                  <span className="text-[#7C8792]">Inbound / Genuine Misdial</span>
                )}
              </div>

              <h3 className="relative mt-5 max-w-[18ch] font-serif text-4xl font-normal leading-[1.02] tracking-[-0.01em] text-[#EFECE6] sm:text-5xl lg:text-[54px]">
                {chapter.shortTitle}
              </h3>
              <p className="relative mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#7C8792]">
                {chapter.title}
              </p>

              <p className="relative mt-6 font-mono text-[8.5px] uppercase tracking-[0.16em] text-[#7C8792]">
                Objective
              </p>
              <p className="relative mt-2 max-w-[58ch] font-display text-[15px] leading-[1.72] text-[#B8C1CA]">
                {chapter.description}
              </p>

              <blockquote className="relative mt-6 border-l-2 border-[#C85A32] pl-4">
                <p className="max-w-[52ch] font-serif text-xl italic leading-[1.45] text-[#D6D1C7] sm:text-2xl">
                  &quot;{chapter.sampleCue}&quot;
                </p>
                <footer className="mt-2 font-mono text-[9px] uppercase tracking-[0.14em] text-[#7C8792]">
                  Mira Halvorsen / line open
                </footer>
              </blockquote>

              <div className="relative mt-7 border border-[#262C33] bg-[#13171B]">
                <div className="flex items-center justify-between border-b border-[#262C33] px-3 py-2 font-mono text-[9px] uppercase tracking-[0.16em] text-[#7C8792]">
                  <span>Hard gate</span>
                  <span className="text-[#A6B0B9]">Server-side</span>
                </div>
                <code className="block px-3 py-4 font-mono text-[13px] leading-none text-[#E8845E] sm:text-sm">
                  <span className="mr-2 text-[#7C8792]">&gt;</span>
                  {chapter.gate}
                </code>
              </div>

              <dl className="relative mt-3 grid grid-cols-2 gap-px border border-[#262C33] bg-[#262C33] sm:grid-cols-3">
                <div className="bg-[#111417] p-3">
                  <dt className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-[#7C8792]">
                    Trust shift
                  </dt>
                  <dd className="mt-1 font-mono text-[11px] text-[#EFECE6]">
                    {chapter.trustShift.replace("TRUST: ", "")}
                  </dd>
                </div>
                <div className="bg-[#111417] p-3">
                  <dt className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-[#7C8792]">
                    Memory nodes
                  </dt>
                  <dd className="mt-1 font-mono text-[11px] text-[#EFECE6]">
                    {chapter.memoryNodesDisplay}
                  </dd>
                </div>
                <div className="col-span-2 bg-[#111417] p-3 sm:col-span-1">
                  <dt className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-[#7C8792]">
                    Barge-in
                  </dt>
                  <dd className="mt-1 font-mono text-[11px] uppercase text-[#EFECE6]">
                    {chapter.interruptSensitivity}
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

export default ChapterAtlas;

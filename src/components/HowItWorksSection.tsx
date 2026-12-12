"use client";

import React from "react";
import { ArrowRight } from "lucide-react";
import data from "@/content/offbyone-landing.en.json";

/**
 * Section 02: #how-it-works (4-column Swiss architectural pipeline)
 * Zero capsule pills, zero em/en dashes, crisp 1px hairlines and vector diagrams.
 */
export function HowItWorksSection() {
  const section = data.howItWorks;

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="border-t border-[#262C33] bg-[#111417] text-[#EFECE6]"
    >
      <div className="mx-auto max-w-[1360px] border-x border-[#262C33]">
        {/* Header block */}
        <div className="border-b border-[#262C33] px-6 py-12 sm:px-10 lg:px-12 lg:py-16">
          <div className="flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#A6B0B9]">
            <span className="inline-block h-2 w-2 rounded-none bg-[#C85A32]" aria-hidden="true" />
            <span>{section.eyebrow}</span>
          </div>

          <h2
            id="how-it-works-heading"
            className="mt-5 font-serif text-4xl font-normal leading-[1.06] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl lg:text-[58px]"
          >
            <span className="block">{section.headlineLine1}</span>
            <span className="block">
              {section.headlineLine2Prefix}
              <em className="italic text-[#C85A32]">{section.headlineLine2Italic}</em>
            </span>
          </h2>

          <p className="mt-4 max-w-[680px] font-display text-[15px] leading-[1.65] text-[#A6B0B9] sm:text-base">
            {section.subheadline}
          </p>
        </div>

        {/* 4-step architectural grid. gap-px paints true hairlines at every breakpoint. */}
        <ol className="grid grid-cols-1 gap-px bg-[#262C33] md:grid-cols-2 lg:grid-cols-4">
          {section.steps.map((step) => {
            const isWideDiagram = step.imageAspect === "920/200";

            return (
              <li
                key={step.number}
                className="flex flex-col justify-between bg-[#111417] p-6 lg:p-7"
              >
                <div>
                  <div className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[#EFECE6]">
                    <span className="text-[#E8845E]">{step.number}</span> / {step.code}
                  </div>
                  <p className="mt-1 font-display text-sm text-[#A6B0B9]">{step.subtitle}</p>

                  {/* Vector diagram frame: step 04 keeps its native 920x200 ratio */}
                  <div className="mt-5 overflow-hidden border border-[#262C33] bg-[#13171B]">
                    <img
                      src={step.svgPath}
                      alt={step.imageAlt}
                      className={
                        isWideDiagram
                          ? "block h-auto w-full object-contain"
                          : "block aspect-[420/220] w-full object-cover"
                      }
                    />
                  </div>

                  <p className="mt-5 font-display text-sm leading-[1.65] text-obo-text-soft">
                    {step.description}
                  </p>
                </div>

                <div className="mt-6 border-t border-[#262C33] pt-3.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#7C8792]">
                  {step.footerTag}
                </div>
              </li>
            );
          })}
        </ol>

        {/* Bottom stack telemetry strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#262C33] bg-[#13171B] px-6 py-4 sm:px-10 lg:px-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#A6B0B9]">
            {section.stackFooter.stack}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#7C8792]">
              {section.stackFooter.telemetry}
            </span>
            <a
              href={section.stackFooter.ctaHref}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-[2px] border border-[#36404A] bg-[#161B20] px-4 font-mono text-xs text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-[#C85A32]"
            >
              <span>{section.stackFooter.ctaLabel}</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#C85A32]" strokeWidth={1.75} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export default HowItWorksSection;

"use client";

import React from "react";
import { ArrowRight } from "lucide-react";
import data from "@/content/offbyone-landing.en.json";

/**
 * Section 02: #how-it-works (4-Column Swiss Architectural Pipeline)
 * Zero capsule pills, zero em/en dashes, crisp 1px hairlines & true vector SVG diagrams.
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
        {/* Header Block */}
        <div className="border-b border-[#262C33] px-6 py-12 sm:px-10 lg:px-12 lg:py-16">
          <div className="flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#8C96A0]">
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

        {/* 4-Step Architectural Grid */}
        <ol className="grid grid-cols-1 divide-y divide-[#262C33] md:grid-cols-2 md:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {section.steps.map((step) => (
            <li
              key={step.number}
              className="flex flex-col justify-between p-6 md:border-b md:border-[#262C33] lg:border-b-0 lg:p-7"
            >
              <div>
                <div className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[#EFECE6]">
                  <span className="text-[#C85A32]">{step.number}</span> / {step.code}
                </div>
                <p className="mt-1 font-display text-sm text-[#8C96A0]">{step.subtitle}</p>

                {/* Crisp Vector Diagram Frame */}
                <div className="mt-5 overflow-hidden border border-[#262C33] bg-[#13171B]">
                  <img
                    src={step.svgPath}
                    alt={`${step.code}: ${step.subtitle}`}
                    className="block aspect-[420/220] w-full object-cover"
                  />
                </div>

                <p className="mt-5 font-display text-sm leading-[1.65] text-[#B8C1CA]">
                  {step.description}
                </p>
              </div>

              <div className="mt-6 border-t border-[#262C33] pt-3.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#7C8792]">
                {step.footerTag}
              </div>
            </li>
          ))}
        </ol>

        {/* Bottom Stack Telemetry Strip */}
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

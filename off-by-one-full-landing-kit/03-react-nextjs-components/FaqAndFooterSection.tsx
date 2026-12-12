"use client";

import React from "react";
import { ArrowRight } from "lucide-react";
import data from "@/content/offbyone-landing.en.json";
// Replace inline mark with <OffByOneLogo variant="compact" theme="dark" size={30} /> from off-by-one-brand-kit-hq.zip

interface FaqAndFooterProps {
  onAnswerCall?: () => void;
  onResetMemory?: () => void;
}

/**
 * Section 05: #faq + Architectural <footer>
 * Zero capsule pills, zero em/en dashes, full privacy & AI voice transparency disclosure.
 */
export function FaqAndFooterSection({ onAnswerCall, onResetMemory }: FaqAndFooterProps) {
  const faq = data.faq;
  const footer = data.footer;

  return (
    <div className="border-t border-[#262C33] bg-[#111417] text-[#EFECE6]">
      {/* FAQ SECTION */}
      <section id="faq" aria-labelledby="faq-heading">
        <div className="mx-auto max-w-[1360px] border-x border-[#262C33]">
          <div className="border-b border-[#262C33] px-6 py-12 sm:px-10 lg:px-12 lg:py-16">
            <div className="flex items-center gap-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#8C96A0]">
              <span className="inline-block h-2 w-2 rounded-none bg-[#C85A32]" aria-hidden="true" />
              <span>{faq.eyebrow}</span>
            </div>

            <h2
              id="faq-heading"
              className="mt-5 font-serif text-4xl font-normal leading-[1.06] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl lg:text-[58px]"
            >
              <span className="block">{faq.headlineLine1}</span>
              <span className="block">
                {faq.headlineLine2Prefix}
                <em className="italic text-[#C85A32]">{faq.headlineLine2Italic}</em>
              </span>
            </h2>

            <p className="mt-4 max-w-[620px] font-display text-[15px] leading-[1.65] text-[#A6B0B9] sm:text-base">
              {faq.subheadline}
            </p>
          </div>

          {/* 4-Column Sharp Hairline FAQ Grid */}
          <div className="grid grid-cols-1 divide-y divide-[#262C33] md:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            {faq.items.map((item) => (
              <article
                key={item.number}
                className="flex flex-col justify-between p-6 md:border-b md:border-[#262C33] lg:border-b-0 lg:p-7"
              >
                <div>
                  <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8C96A0]">
                    <span className="text-[#C85A32]">{item.number}</span> / {item.topic}
                  </div>
                  <h3 className="mt-3.5 font-display text-base font-semibold leading-[1.35] text-[#EFECE6]">
                    {item.question}
                  </h3>
                  <p className="mt-3 font-display text-sm leading-[1.65] text-[#A6B0B9]">
                    {item.answer}
                  </p>
                </div>

                <div className="mt-6 border-t border-[#262C33] pt-3.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#7C8792]">
                  {item.tag}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ARCHITECTURAL FOOTER */}
      <footer className="border-t border-[#262C33] bg-[#0E1114]">
        <div className="mx-auto max-w-[1360px] border-x border-[#262C33]">
          <div className="grid grid-cols-1 divide-y divide-[#262C33] sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            {/* Brand Column */}
            <div className="p-6 sm:p-8">
              <div className="inline-flex items-center gap-3">
                <svg width={28} height={28} viewBox="0 0 320 320" fill="none" aria-hidden="true">
                  <path
                    d="M 142.00,52.28 A 116.00,116.00 0 1,0 142.00,283.72 L 142.00,237.54 A 70.00,70.00 0 1,1 142.00,98.46 Z"
                    fill="#EFECE6"
                  />
                  <path
                    d="M 158.00,44.28 A 116.00,116.00 0 1,1 158.00,275.72 L 158.00,229.54 A 70.00,70.00 0 1,0 158.00,90.46 Z"
                    fill="#EFECE6"
                  />
                  <rect x="236" y="40" width="36" height="36" fill="#C85A32" />
                </svg>
                <span className="font-display text-lg font-semibold tracking-[-0.025em] text-[#EFECE6]">
                  Off by One
                </span>
              </div>
              <p className="mt-4 font-display text-sm leading-[1.6] text-[#EFECE6]">
                {footer.tagline}
              </p>
              <p className="mt-2 font-display text-xs text-[#7C8792]">
                {footer.subTagline}
              </p>
            </div>

            {/* Experience Links */}
            <div className="p-6 sm:p-8">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C96A0]">
                EXPERIENCE
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {footer.experienceLinks.map((l) => (
                  <li key={l.label}>
                    <a
                      href={l.href}
                      className="text-[#C8D1D9] transition-colors hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-[#C85A32]"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Technical Links */}
            <div className="p-6 sm:p-8">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C96A0]">
                TECHNICAL
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {footer.technicalLinks.map((l) => (
                  <li key={l.label}>
                    <a
                      href={l.href}
                      className="text-[#C8D1D9] transition-colors hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-[#C85A32]"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Hackathon Entry & Final CTA */}
            <div className="p-6 sm:p-8">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C96A0]">
                HACKATHON ENTRY
              </h3>
              <p className="mt-3 font-display text-xs leading-[1.6] text-[#A6B0B9]">
                {footer.hackathonEntry}
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={onAnswerCall}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-[2px] bg-[#B24822] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#C85A32] focus-visible:outline-2 focus-visible:outline-[#EFECE6]"
                >
                  <span>Answer Call 01</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onResetMemory}
                  className="inline-flex min-h-[42px] items-center rounded-[2px] border border-[#36404A] bg-[#161B20] px-4 font-mono text-xs text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-[#C85A32]"
                >
                  Reset Memory
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Legal & Transparency Rail */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#262C33] px-6 py-4 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#7C8792] sm:px-8">
            <span>{footer.copyright}</span>
            <span className="text-[#A6B0B9]">{footer.disclosure}</span>
            <span>{footer.buildMeta}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default FaqAndFooterSection;

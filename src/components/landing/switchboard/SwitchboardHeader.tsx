"use client";

import { useState } from "react";
import { OffByOneLogo } from "@/components/OffByOneLogo";

const NAV_LINKS = [
  { label: "The Calls", href: "#calls" },
  { label: "Mechanism", href: "#mechanism" },
  { label: "Endings", href: "#endings" },
  { label: "Proof", href: "#proof" },
  { label: "FAQ", href: "#faq" },
] as const;

export function SwitchboardHeader() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#262C33] bg-[#111417]">
      <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-2 border-x border-[#262C33] px-2.5 sm:gap-3 sm:px-6 lg:px-8">
        <a
          href="/"
          aria-label="Off by One home"
          className="inline-flex shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
        >
          <OffByOneLogo variant="compact" theme="dark" size={24} interactive={false} />
        </a>

        <nav
          aria-label="Section navigation"
          className="hidden items-center gap-6 lg:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A6B0B9] transition-colors hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <a
            href="/judge"
            className="hidden min-h-[40px] items-center border border-[#2E363E] px-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#EFECE6] transition-colors hover:border-[#C85A32] hover:text-[#E8845E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] md:inline-flex"
          >
            Judge View
          </a>

          <a
            href="/call"
            className="inline-flex min-h-[40px] items-center border border-obo-terracotta bg-obo-terracotta-aa px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-obo-paper transition-colors hover:border-obo-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obo-paper sm:px-4"
          >
            <span className="sm:hidden">Answer 01</span>
            <span className="hidden sm:inline">Answer Call 01</span>
          </a>

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="switchboard-mobile-nav"
            className="inline-flex min-h-[40px] items-center border border-[#2E363E] px-2.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] lg:hidden"
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>
      </div>

      <div
        id="switchboard-mobile-nav"
        hidden={!menuOpen}
        className="border-t border-[#262C33] bg-[#111417] lg:hidden"
      >
        <nav aria-label="Mobile section navigation" className="px-3 py-2 sm:px-6">
          <ul>
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-[44px] items-center border-b border-[#262C33] px-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[#A6B0B9] transition-colors hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32]"
                >
                  {link.label}
                </a>
              </li>
            ))}
            <li>
              <a
                href="/judge"
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center px-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[#E8845E] transition-colors hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32]"
              >
                Judge View
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}

export default SwitchboardHeader;

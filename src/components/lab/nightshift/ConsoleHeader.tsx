"use client";

import { useEffect, useState } from "react";
import { OffByOneLogo } from "@/components/OffByOneLogo";
import { StatusSquare } from "./ConsolePrimitives";

const NAV_ITEMS = [
  { label: "CHANNELS", href: "#channels" },
  { label: "TRACE", href: "#session" },
  { label: "MEMORY", href: "#memory" },
  { label: "TELEMETRY", href: "#telemetry" },
  { label: "PRIVACY", href: "#privacy" },
] as const;

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Operator strip: brand, channel navigation, and a UTC clock.
 * The clock starts from a static value and only ticks after mount, so the
 * server HTML and the first client render always agree.
 */
export function ConsoleHeader() {
  const [clock, setClock] = useState<string>("--:--:--");

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setClock(
        `${twoDigits(now.getUTCHours())}:${twoDigits(
          now.getUTCMinutes(),
        )}:${twoDigits(now.getUTCSeconds())}`,
      );
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-[#262C33] bg-[#111417]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:block focus:border focus:border-[#C85A32] focus:bg-[#111417] focus:px-3 focus:py-2 focus:font-mono focus:text-[10px] focus:uppercase focus:tracking-[0.12em] focus:text-[#EFECE6]"
      >
        Skip to main content
      </a>
      <div className="mx-auto w-full max-w-[1440px] border-x border-[#262C33]">
        <div className="flex min-h-[58px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6 lg:px-8">
          <a
            href="/"
            aria-label="Off by One home"
            className="inline-flex shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
          >
            <OffByOneLogo variant="compact" theme="dark" size={28} />
          </a>

          <span
            aria-hidden="true"
            className="hidden h-4 w-px bg-[#3C4650] sm:block"
          />

          <p className="hidden font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#A6B0B9] sm:block">
            Night Shift Console / Operator Board
          </p>

          <nav
            aria-label="Console sections"
            className="ml-auto hidden items-center gap-5 lg:flex"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#A6B0B9] transition-colors hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <a
            href="/call"
            className="ml-auto inline-flex min-h-[34px] items-center border border-[#C85A32] bg-[#B24822] px-3 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#EFECE6] transition-colors hover:bg-[#E8845E] hover:text-[#111417] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8845E] lg:ml-0"
          >
            Open Line
          </a>
        </div>

        {/* Status rail */}
        <div
          aria-label="Operator status"
          role="group"
          className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#262C33] bg-[#13171B] px-4 py-2 font-mono text-[9px] uppercase tracking-[0.12em] text-[#7C8792] sm:px-6 sm:text-[10px] lg:px-8"
        >
          <span className="inline-flex items-center gap-1.5">
            <StatusSquare tone="live" />
            <span className="text-[#EFECE6]">CH 01-05</span>
            <span>ARMED</span>
          </span>

          <span aria-hidden="true" className="text-[#3C4650]">
            /
          </span>

          <span className="inline-flex items-center gap-1.5">
            <span>TRUST</span>
            <span className="tabular-nums text-[#EFECE6]">10-80</span>
          </span>

          <span aria-hidden="true" className="text-[#3C4650]">
            /
          </span>

          <span className="inline-flex items-center gap-1.5">
            <span>MEMORY</span>
            <span className="text-[#EFECE6]">5 TYPES</span>
          </span>

          <span aria-hidden="true" className="text-[#3C4650]">
            /
          </span>

          <span className="inline-flex items-center gap-1.5">
            <StatusSquare tone="pending" />
            <span>LINK</span>
            <span className="text-[#D6D1C7]">STANDBY</span>
          </span>

          <span className="ml-auto inline-flex items-center gap-1.5 text-[#A6B0B9]">
            <span>UTC</span>
            <span className="tabular-nums text-[#EFECE6]">{clock}</span>
          </span>
        </div>
      </div>
    </header>
  );
}

export default ConsoleHeader;

import type { Metadata } from "next";
import { ArchiveMasthead } from "@/components/lab/archive/ArchiveMasthead";
import { ArchiveCover } from "@/components/lab/archive/ArchiveCover";
import { ArchiveEditorsNote } from "@/components/lab/archive/ArchiveEditorsNote";
import { CallContactSheet } from "@/components/lab/archive/CallContactSheet";
import { ArchivePullQuote } from "@/components/lab/archive/ArchivePullQuote";
import { ArchiveEndings } from "@/components/lab/archive/ArchiveEndings";
import { ArchiveUnderThePaper } from "@/components/lab/archive/ArchiveUnderThePaper";
import { ArchiveFaq } from "@/components/lab/archive/ArchiveFaq";
import { ArchiveFooter } from "@/components/lab/archive/ArchiveFooter";

export const metadata: Metadata = {
  title: "Off by One | Archive",
  description:
    "A literary archive issue of Off by One: five real-time calls, one persistent memory graph, three endings. A smudged number on a box marked DAD - DESK starts it.",
  robots: {
    index: false,
    follow: false,
  },
};

/**
 * Lab variant C: Archive Contact Sheet.
 * A deliberately light, printed inversion of the production landing page.
 */
export default function ArchivePage() {
  return (
    <div className="min-h-screen bg-[#EFECE6] font-display text-[#111417]">
      <a
        href="#main"
        className="fixed -top-24 left-4 z-[60] inline-flex min-h-[44px] items-center border border-[#111417] bg-[#111417] px-4 font-mono text-[10px] uppercase tracking-[0.14em] text-[#EFECE6] focus:top-4 focus:outline-2 focus:outline-offset-2 focus:outline-[#B24822]"
      >
        Skip to content
      </a>

      <ArchiveMasthead />

      <main id="main">
        <ArchiveCover />
        <ArchiveEditorsNote />
        <CallContactSheet />
        <ArchivePullQuote />
        <ArchiveEndings />
        <ArchiveUnderThePaper />
        <ArchiveFaq />
      </main>

      <ArchiveFooter />
    </div>
  );
}

import type { Metadata } from "next";
import { ConsoleHeader } from "@/components/lab/nightshift/ConsoleHeader";
import { NightShiftHero } from "@/components/lab/nightshift/NightShiftHero";
import { LiveSession } from "@/components/lab/nightshift/LiveSession";
import { ChapterBoard } from "@/components/lab/nightshift/ChapterBoard";
import { MemoryGraph } from "@/components/lab/nightshift/MemoryGraph";
import { TelemetryStrip } from "@/components/lab/nightshift/TelemetryStrip";
import { HowItWorksConsole } from "@/components/lab/nightshift/HowItWorksConsole";
import { EndingsBoard } from "@/components/lab/nightshift/EndingsBoard";
import { PrivacyTerminal } from "@/components/lab/nightshift/PrivacyTerminal";
import { ConsoleFooter } from "@/components/lab/nightshift/ConsoleFooter";

export const metadata: Metadata = {
  title: "Off by One | Night Shift",
  description:
    "A dark operator-console view of Off by One: five real-time calls, one persistent memory graph, and three deterministic endings. Twilio Voice AI Hackathon, Track 2.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function NightShiftPage() {
  return (
    <>
      <ConsoleHeader />
      <main id="main-content" className="bg-[#111417] text-[#EFECE6]">
        <NightShiftHero />
        <LiveSession />
        <ChapterBoard />
        <MemoryGraph />
        <TelemetryStrip />
        <HowItWorksConsole />
        <EndingsBoard />
        <PrivacyTerminal />
      </main>
      <ConsoleFooter />
    </>
  );
}

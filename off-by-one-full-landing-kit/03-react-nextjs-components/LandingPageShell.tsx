"use client";

import React from "react";
import { OffByOneHero } from "@/components/OffByOneHero";
import { HowItWorksSection } from "@/components/HowItWorksSection";
import { TheArcSection } from "@/components/TheArcSection";
import { JudgeViewSection } from "@/components/JudgeViewSection";
import { FaqAndFooterSection } from "@/components/FaqAndFooterSection";

/**
 * Complete 5-Section Off by One Landing Page Assembly
 * Drop into src/app/page.tsx and wire handlers to your Twilio Voice JS SDK & SQLite reset API.
 */
export default function OffByOneLandingPage() {
  const handleAnswerCall = (chapterNumber = "01") => {
    window.location.href = `/call?chapter=${chapterNumber}`;
  };

  const handleResetMemory = async () => {
    try {
      await fetch("/api/session/reset", { method: "POST" });
    } catch {
      // Handle offline preview gracefully
    }
  };

  return (
    <div className="bg-[#111417] text-[#EFECE6]">
      <OffByOneHero onAnswerCall={handleAnswerCall} />
      <HowItWorksSection />
      <TheArcSection />
      <JudgeViewSection onResetMemory={handleResetMemory} />
      <FaqAndFooterSection
        onAnswerCall={() => handleAnswerCall("01")}
        onResetMemory={handleResetMemory}
      />
    </div>
  );
}

"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { OffByOneHero } from "@/components/OffByOneHero";
import { HowItWorksSection } from "@/components/HowItWorksSection";
import { TheArcSection } from "@/components/TheArcSection";
import { JudgeViewSection } from "@/components/JudgeViewSection";
import { FaqAndFooterSection } from "@/components/FaqAndFooterSection";

const SESSION_KEY_STORAGE = "obo.sessionKey";

/**
 * Reads (or creates) the current browser session key using the same
 * `obo.sessionKey` storage slot as the call experience, so reset and
 * transcript export target the isolated session the caller will use.
 */
function currentSessionKey(): string {
  if (typeof window === "undefined") return "client:web_demo";

  try {
    const existing = window.localStorage.getItem(SESSION_KEY_STORAGE);
    if (existing && existing.startsWith("client:web_")) return existing;

    const uuid =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
    const next = `client:web_${uuid}`;

    window.localStorage.setItem(SESSION_KEY_STORAGE, next);
    return next;
  } catch {
    return `client:web_${Date.now().toString(16)}`;
  }
}

/**
 * Complete 5-section Off by One marketing landing assembly.
 * Mount under `src/app/about/page.tsx`; the shell owns the <main> landmark.
 */
export default function LandingPageShell() {
  const router = useRouter();

  const handleAnswerCall = (chapterNumber = "01") => {
    const chapter = Number.parseInt(chapterNumber, 10);
    router.push(`/call?chapter=${Number.isFinite(chapter) ? chapter : 1}`);
  };

  const handleCallByPhone = () => {
    router.push("/call?mode=pstn");
  };

  const handleResetMemory = async () => {
    const response = await fetch("/api/session/reset", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessionKey: currentSessionKey() }),
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Reset failed with status ${response.status}`);
    }
  };

  const handleDownloadLog = async () => {
    const sessionKey = currentSessionKey();
    const response = await fetch(
      `/api/session/transcript?key=${encodeURIComponent(sessionKey)}`,
      { cache: "no-store" },
    );

    if (!response.ok) {
      throw new Error(`Transcript fetch failed with status ${response.status}`);
    }

    const text = await response.text();
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const safeName = sessionKey.replace(/[^A-Za-z0-9]+/g, "-");

    anchor.href = url;
    anchor.download = `off-by-one-transcript-${safeName}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div id="top" className="bg-[#111417] text-[#EFECE6]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:border focus:border-[#C85A32] focus:bg-[#111417] focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:uppercase focus:tracking-[0.1em] focus:text-[#EFECE6]"
      >
        Skip to content
      </a>
      <main id="main-content" className="bg-[#111417] text-[#EFECE6]">
        <OffByOneHero onAnswerCall={handleAnswerCall} onCallByPhone={handleCallByPhone} />
        <HowItWorksSection />
        <TheArcSection />
        <JudgeViewSection onResetMemory={handleResetMemory} onDownloadLog={handleDownloadLog} />
        <FaqAndFooterSection
          onAnswerCall={() => handleAnswerCall("01")}
          onResetMemory={handleResetMemory}
        />
      </main>
    </div>
  );
}

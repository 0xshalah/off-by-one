"use client";

import React from "react";
import { Lock } from "lucide-react";

export interface RateLimitBannerProps {
  /** Remaining seconds from HTTP 429 Retry-After header */
  remainingSeconds: number;
  /** Total window length used to compute segmented meter progress */
  totalWindowSeconds?: number;
  /** Masked source or endpoint detail */
  detailText?: string;
  /** Compact inline variant for /call simulation form and action rows */
  compact?: boolean;
}

const TOTAL_SEGMENTS = 24;

/**
 * Reusable HTTP 429 Rate-Limit Alert & Segmented Cooldown Meter.
 * Drop directly above /call simulation controls or /judge action triggers.
 * Strictly sharp rectangular geometry (zero capsule pills, zero em/en dashes).
 */
export function RateLimitBanner({
  remainingSeconds,
  totalWindowSeconds = 30,
  detailText = "Rate limit exceeded on /api/simulate/turn",
  compact = false,
}: RateLimitBannerProps) {
  if (remainingSeconds <= 0) return null;

  const filledSegments = Math.max(
    1,
    Math.min(
      TOTAL_SEGMENTS,
      Math.ceil((remainingSeconds / Math.max(1, totalWindowSeconds)) * TOTAL_SEGMENTS)
    )
  );

  if (compact) {
    return (
      <div
        role="alert"
        aria-live="assertive"
        className="border border-[#C85A32] border-l-[3px] bg-[#1B1310] px-3.5 py-2.5 font-mono text-xs text-[#EFECE6]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-[#E8845E]">
            RATE LIMIT REACHED [429]
          </span>
          <span className="text-[11px] text-[#EFECE6]">
            RETRY IN {remainingSeconds}S
          </span>
        </div>
        <div className="mt-2 flex items-center gap-[2px]" aria-hidden="true">
          {Array.from({ length: TOTAL_SEGMENTS }).map((_, idx) => (
            <span
              key={idx}
              className={`obo-cooldown-seg block h-1.5 flex-1 rounded-none ${
                idx < filledSegments ? "bg-[#C85A32]" : "bg-[#262C33]"
              }`}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="border border-[#C85A32] bg-[#1B1310] p-5 text-[#EFECE6]"
    >
      <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#E8845E]">
        ALERT: RATE LIMIT EXCEEDED // HTTP 429
      </div>
      <h3 className="mt-2 font-mono text-xl font-semibold tracking-tight text-[#E8845E]">
        TOO MANY REQUESTS [429]
      </h3>
      <p className="mt-1.5 font-mono text-xs text-[#C8D1D9]">{detailText}</p>

      <div className="mt-5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#EFECE6]">
        RETRY ALLOWED IN {remainingSeconds}S
      </div>

      {/* 24-Segment Sharp Rectangular Terracotta Cooldown Bar */}
      <div
        className="mt-2 flex items-center gap-[3px] border border-[#36404A] bg-[#111417] p-1.5"
        role="progressbar"
        aria-valuenow={remainingSeconds}
        aria-valuemin={0}
        aria-valuemax={totalWindowSeconds}
        aria-label={`Rate limit cooldown: ${remainingSeconds} seconds remaining`}
      >
        {Array.from({ length: TOTAL_SEGMENTS }).map((_, idx) => (
          <span
            key={idx}
            className={`obo-cooldown-seg block h-2.5 flex-1 rounded-none ${
              idx < filledSegments ? "bg-[#C85A32]" : "bg-[#262C33]"
            }`}
          />
        ))}
      </div>

      <button
        type="button"
        disabled
        className="mt-4 flex min-h-[42px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-[2px] border border-[#36404A] bg-[#161B20] font-mono text-xs text-[#A6B0B9]"
      >
        <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        <span>Button Cooldown: {remainingSeconds}s Locked</span>
      </button>
    </div>
  );
}

export default RateLimitBanner;

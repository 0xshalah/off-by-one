"use client";

import React from "react";
import { Lock, Unlock } from "lucide-react";

export interface JudgePstnUnlockPanelProps {
  authorized: boolean;
  maskedNumber: string;
  bearerTag: string;
  restrictionMessage: string;
  fallbackSessionKey: string;
  judgeKeyInput: string;
  onJudgeKeyChange: (val: string) => void;
  onUnlock: () => void;
  onLock?: () => void;
  onSwitchToBrowserSession?: () => void;
  errorMessage?: string | null;
  isSubmitting?: boolean;
}

/**
 * Reusable 403 FORBIDDEN E.164 PSTN inspection gate for /judge.
 * Keeps browser sessions zero-login while protecting PSTN caller records
 * behind an explicit Judge Access Key.
 */
export function JudgePstnUnlockPanel({
  authorized,
  maskedNumber,
  bearerTag,
  restrictionMessage,
  fallbackSessionKey,
  judgeKeyInput,
  onJudgeKeyChange,
  onUnlock,
  onLock,
  onSwitchToBrowserSession,
  errorMessage,
  isSubmitting = false,
}: JudgePstnUnlockPanelProps) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUnlock();
  };

  if (authorized) {
    return (
      <div className="border border-[#36404A] border-l-[3px] border-l-[#C85A32] bg-[#161B20] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262C33] pb-3 font-mono text-[11px] uppercase tracking-[0.1em]">
          <span className="inline-flex items-center gap-2 text-[#EFECE6]">
            <Unlock
              className="h-3.5 w-3.5 text-[#E8845E]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>E.164 PSTN CALL INSPECTION [AUTHORIZED // 200 OK]</span>
          </span>
          {onLock && (
            <button
              type="button"
              onClick={onLock}
              className="rounded-[2px] border border-[#36404A] bg-[#111417] px-3 py-1 text-[10.5px] text-[#A6B0B9] hover:border-[#C85A32] hover:text-[#EFECE6]"
            >
              Lock PSTN View
            </button>
          )}
        </div>

        <div className="mt-4 font-mono text-sm text-[#EFECE6]">
          {maskedNumber}{" "}
          <span className="ml-2 text-xs text-[#A6B0B9]">{bearerTag}</span>
        </div>
        <p className="mt-2 font-display text-xs leading-[1.6] text-[#A6B0B9]">
          Judge Access Key verified via HttpOnly cookie. You can now inspect
          isolated PSTN call transcripts, SQLite memory nodes, and reset
          controls for this E.164 session.
        </p>
      </div>
    );
  }

  return (
    <div className="border border-[#262C33] bg-[#13171B] p-6">
      <div className="flex items-center gap-2 border-b border-[#262C33] pb-3 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#EFECE6]">
        <Lock
          className="h-3.5 w-3.5 text-[#E8845E]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span>E.164 PSTN CALL INSPECTION [RESTRICTED // 403 FORBIDDEN]</span>
      </div>

      <div className="mt-4 font-mono text-sm text-[#EFECE6]">
        {maskedNumber}{" "}
        <span className="ml-2 text-xs text-[#7C8792]">{bearerTag}</span>
      </div>

      <p className="mt-3 font-mono text-xs leading-[1.65] text-[#A6B0B9]">
        {restrictionMessage}
      </p>

      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <label htmlFor="pstn-judge-key" className="sr-only">
          Judge Access Key
        </label>
        <input
          id="pstn-judge-key"
          type="password"
          autoComplete="off"
          value={judgeKeyInput}
          onChange={(e) => onJudgeKeyChange(e.target.value)}
          placeholder="Enter Judge Access Key..."
          className="min-h-[42px] flex-1 rounded-[2px] border border-[#36404A] bg-[#111417] px-3.5 font-mono text-xs text-[#EFECE6] placeholder:text-[#7C8792] focus:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EFECE6]"
        />
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-[42px] items-center justify-center rounded-[2px] border border-[#B24822] bg-[#B24822] px-5 text-xs font-semibold text-white transition-colors hover:border-[#EFECE6] focus-visible:outline-2 focus-visible:outline-[#EFECE6] disabled:opacity-60"
        >
          {isSubmitting ? "Verifying..." : "Unlock PSTN Inspection"}
        </button>
      </form>

      {errorMessage && (
        <p
          role="alert"
          className="mt-3 border-l-2 border-[#C85A32] bg-[#1B1310] px-3 py-2 font-mono text-[11px] text-[#EFECE6]"
        >
          {errorMessage}
        </p>
      )}

      {onSwitchToBrowserSession && (
        <button
          type="button"
          onClick={onSwitchToBrowserSession}
          className="mt-4 font-mono text-[11px] text-[#A6B0B9] transition-colors hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-[#C85A32]"
        >
          [ View Public Browser Session {fallbackSessionKey} instead ]
        </button>
      )}
    </div>
  );
}

export default JudgePstnUnlockPanel;

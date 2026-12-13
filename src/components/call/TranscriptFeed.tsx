"use client";

import React, { useEffect, useRef } from "react";
import type { CallStageTurn } from "./call-stage.types";
import { CALL_STAGE_COPY } from "./call-stage.copy";

const COPY = CALL_STAGE_COPY;

export interface TranscriptFeedProps {
  turns: CallStageTurn[];
  emptyLabel: string;
}

function labelForTurn(turn: CallStageTurn): string {
  if (turn.eventType) {
    return turn.eventType.replace(/_/g, " ");
  }
  if (turn.role === "system") {
    return COPY.transcript.system;
  }
  return turn.role === "mira" ? COPY.transcript.mira : COPY.transcript.caller;
}

/**
 * Append-only transcript surface. The parent owns every turn; this component
 * only scrolls, labels, and announces additions.
 */
export function TranscriptFeed({
  turns,
  emptyLabel,
}: TranscriptFeedProps): React.ReactElement {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const latestTurn = turns.length > 0 ? turns[turns.length - 1] : null;

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) {
      return;
    }
    node.scrollTop = node.scrollHeight;
  }, [turns.length, latestTurn?.id]);

  return (
    <div
      ref={scrollRef}
      role="log"
      aria-live="polite"
      aria-relevant="additions"
      aria-atomic="false"
      aria-label={COPY.transcript.label}
      tabIndex={0}
      className="obo-scroll max-h-[420px] min-h-[180px] overflow-y-auto border border-[#262C33] bg-[#13171B] p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] sm:max-h-[520px]"
    >
      {turns.length === 0 ? (
        <div className="border border-dashed border-[#262C33] px-3 py-4">
          <p className="min-w-0 break-words font-mono text-[10px] uppercase leading-[1.6] tracking-[0.1em] text-[#7C8792]">
            {emptyLabel}
          </p>
        </div>
      ) : (
        <ol className="space-y-3.5">
          {turns.map((turn) => {
            const isSystem = turn.role === "system" || Boolean(turn.eventType);

            if (isSystem) {
              return (
                <li
                  key={turn.id}
                  className="min-w-0 border border-[#C85A32]/70 border-l-[3px] border-l-[#C85A32] bg-[#1B1310] px-3 py-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.1em] text-[#E8845E]">
                    <span className="min-w-0 break-words">
                      {labelForTurn(turn)}
                    </span>
                    <time className="shrink-0">{turn.time}</time>
                  </div>
                  <p className="mt-1 min-w-0 break-words font-mono text-[11px] leading-[1.55] text-[#EFECE6]">
                    {turn.text}
                  </p>
                </li>
              );
            }

            const isMira = turn.role === "mira";
            return (
              <li
                key={turn.id}
                className="grid min-w-0 grid-cols-[42px_minmax(0,1fr)] gap-2"
              >
                <time className="pt-0.5 font-mono text-[10px] leading-[1.7] text-[#7C8792]">
                  {turn.time}
                </time>
                <div
                  className={`min-w-0 border-l-2 pl-2.5 ${
                    isMira ? "border-[#C85A32]" : "border-[#36404A]"
                  }`}
                >
                  <span
                    className={`block font-mono text-[9px] font-semibold uppercase tracking-[0.12em] ${
                      isMira ? "text-[#E8845E]" : "text-[#A6B0B9]"
                    }`}
                  >
                    {labelForTurn(turn)}
                  </span>
                  <p className="mt-1 min-w-0 break-words font-mono text-[11px] leading-[1.6] text-[#C8D1D9]">
                    &ldquo;{turn.text}&rdquo;
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export default TranscriptFeed;

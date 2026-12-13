"use client";

import React, { useEffect, useRef, useState } from "react";
import type { CallStageTurn } from "./call-stage.types";
import { CALL_STAGE_COPY } from "./call-stage.copy";

const COPY = CALL_STAGE_COPY;

/** Distance from the bottom that still counts as following the latest turn. */
const PINNED_THRESHOLD_PX = 48;
const JUMP_LABEL = "Jump to latest";

function isNearBottom(node: HTMLDivElement): boolean {
  return (
    node.scrollHeight - node.scrollTop - node.clientHeight < PINNED_THRESHOLD_PX
  );
}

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
 *
 * Follow is opt-in: new turns scroll into view only while the reader is near
 * the bottom. Otherwise the turn is counted and a "Jump to latest" control is
 * offered above the log, so reading position is never taken away.
 */
export function TranscriptFeed({
  turns,
  emptyLabel,
}: TranscriptFeedProps): React.ReactElement {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pinnedRef = useRef(true);
  const seenCountRef = useRef(0);
  const seenIdRef = useRef<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const latestTurn = turns.length > 0 ? turns[turns.length - 1] : null;
  // Hide any backlog immediately when the feed empties, before the effect runs.
  const showJump = pendingCount > 0 && turns.length > 0;

  useEffect(() => {
    const node = scrollRef.current;
    const previousCount = seenCountRef.current;
    const previousId = seenIdRef.current;
    const added = turns.length - previousCount;
    const changed =
      turns.length !== previousCount || latestTurn?.id !== previousId;

    seenCountRef.current = turns.length;
    seenIdRef.current = latestTurn?.id ?? null;

    // A cleared or replaced feed (reset, end, new session) starts pinned with
    // no backlog, even if the replacement arrives with turns already in it.
    if (turns.length === 0 || turns.length < previousCount) {
      pinnedRef.current = true;
      setPendingCount(0);
      if (node) {
        node.scrollTop = turns.length === 0 ? 0 : node.scrollHeight;
      }
      return;
    }

    if (!node || !changed) {
      return;
    }

    if (pinnedRef.current) {
      node.scrollTop = node.scrollHeight;
      setPendingCount(0);
      return;
    }

    setPendingCount((current) => current + Math.max(1, added));
  }, [turns.length, latestTurn?.id]);

  // Keep follow state honest when responsive panel heights change.
  useEffect(() => {
    function syncPinned(): void {
      const node = scrollRef.current;
      if (!node) {
        return;
      }
      const pinned = isNearBottom(node);
      pinnedRef.current = pinned;
      if (pinned) {
        setPendingCount(0);
      }
    }

    window.addEventListener("resize", syncPinned);
    return () => {
      window.removeEventListener("resize", syncPinned);
    };
  }, []);

  function handleScroll(): void {
    const node = scrollRef.current;
    if (!node) {
      return;
    }
    const pinned = isNearBottom(node);
    pinnedRef.current = pinned;
    if (pinned) {
      setPendingCount(0);
    }
  }

  function handleJumpToLatest(): void {
    const node = scrollRef.current;
    pinnedRef.current = true;
    setPendingCount(0);
    if (!node) {
      return;
    }
    node.focus({ preventScroll: true });
    node.scrollTop = node.scrollHeight;
  }

  return (
    <div className="flex flex-col gap-2">
      {showJump ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleJumpToLatest}
            aria-label={`${JUMP_LABEL}, ${pendingCount} new ${
              pendingCount === 1 ? "turn" : "turns"
            } below`}
            className="inline-flex min-h-[24px] min-w-[24px] items-center gap-2 border border-[#C85A32] bg-[#1B1310] px-2.5 py-1 font-mono text-[9px] uppercase leading-[1.5] tracking-[0.1em] text-[#E8845E] transition-colors hover:bg-[#251411] hover:text-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]"
          >
            <span>{JUMP_LABEL}</span>
            <span className="text-[#C8D1D9]">
              {pendingCount} new {pendingCount === 1 ? "turn" : "turns"}
            </span>
          </button>
        </div>
      ) : null}

      <div
        ref={scrollRef}
        onScroll={handleScroll}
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
    </div>
  );
}

export default TranscriptFeed;

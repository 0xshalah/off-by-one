"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Download, FileText, RotateCcw } from "lucide-react";
import { OffByOneLogo } from "@/components/OffByOneLogo";
import { MisdialMascotStage } from "@/components/mascot/MisdialMascotStage";
import {
  buildEndingView,
  type EndingDisplayId,
  type EndingView,
} from "@/lib/ending-view";
import {
  bootstrapSessionKey,
  normalizeSessionKey,
  resolveSessionKey,
} from "@/lib/session-key";
import {
  CHAPTER_TITLES,
  type CallStateRecord,
  type ChapterNumber,
  type JudgeEvent,
  type MemoryNode,
  type SessionRecord,
  type Turn,
} from "@/lib/types";
import { ENDING_COPY } from "./ending.copy";

interface SummaryPayload {
  session: SessionRecord;
  nodes: MemoryNode[];
  turns: Turn[];
  events: JudgeEvent[];
  callState: CallStateRecord | null;
}

type LoadState =
  | { kind: "loading" }
  | { kind: "no-key"; key: string | null }
  | { kind: "error"; message: string; key: string | null }
  | { kind: "ready"; key: string; view: EndingView };

interface StatusMessage {
  tone: "error" | "success";
  message: string;
}

const BUTTON_PRIMARY =
  "inline-flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#C85A32] bg-[#B24822] px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#FFFFFF] transition-colors hover:border-[#EFECE6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EFECE6]";
const BUTTON_SECONDARY =
  "inline-flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#36404A] bg-[#161B20] px-4 font-mono text-[11px] uppercase tracking-[0.06em] text-[#EFECE6] transition-colors hover:border-[#C85A32] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]";
const BUTTON_DANGER =
  "inline-flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#C85A32] bg-[#1B1310] px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#E8845E] transition-colors hover:bg-[#251411] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32] disabled:cursor-not-allowed disabled:opacity-60";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function errorFrom(value: unknown): string | null {
  if (!isRecord(value)) return null;
  const error = value.error;
  return typeof error === "string" && error.trim().length > 0 ? error : null;
}

/**
 * Browser keys need the signed owner cookie before the summary read. PSTN keys
 * never bootstrap: they are unlocked through the judge dashboard instead.
 * Returns the key to fetch with, falling back to the original key on failure.
 */
async function resolveOwnerKey(key: string): Promise<string> {
  if (!key.startsWith("client:web_")) return key;

  try {
    const bootstrapped: unknown = await bootstrapSessionKey(key);
    if (typeof bootstrapped === "string") {
      return normalizeSessionKey(bootstrapped) ?? key;
    }
  } catch {
    // The summary fetch reports 401/403 if the owner cookie is still missing.
  }

  return key;
}

function isSummaryPayload(value: unknown): value is SummaryPayload {
  if (!isRecord(value)) return false;
  const sessionValue = value.session;
  if (!isRecord(sessionValue)) return false;
  const session = sessionValue;
  if (
    typeof session.sessionKey !== "string" ||
    typeof session.chapter !== "number" ||
    typeof session.trust !== "number"
  ) {
    return false;
  }
  const flags = session.flags;
  if (
    !isRecord(flags) ||
    typeof flags.factCount !== "number" ||
    typeof flags.endingDelivered !== "boolean"
  ) {
    return false;
  }
  if (
    session.endingBranch !== null &&
    session.endingBranch !== "high_trust" &&
    session.endingBranch !== "middle" &&
    session.endingBranch !== "low_trust"
  ) {
    return false;
  }
  return (
    Array.isArray(value.nodes) &&
    Array.isArray(value.turns) &&
    Array.isArray(value.events) &&
    (value.callState === null || isRecord(value.callState))
  );
}

function padCount(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return Math.max(0, Math.round(value)).toString().padStart(2, "0");
}

function chapterName(chapter: number): string {
  if (chapter >= 1 && chapter <= 5) {
    return CHAPTER_TITLES[chapter as ChapterNumber];
  }
  return "UNKNOWN";
}

function TrustGauge({ trust }: { trust: number }) {
  const clamped = Number.isFinite(trust)
    ? Math.min(100, Math.max(0, Math.round(trust)))
    : 0;
  const x0 = 16;
  const x1 = 304;
  const span = x1 - x0;
  const at = (value: number) => x0 + (value / 100) * span;
  const threshold40 = at(40);
  const threshold70 = at(70);
  const marker = at(clamped);

  return (
    <div className="mt-6 min-w-0 border border-[#262C33] bg-[#13171B] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.08em]">
        <span className="text-[#A6B0B9]">{ENDING_COPY.trust.label}</span>
        <span className="text-[#EFECE6]">{clamped} / 100</span>
      </div>

      <svg
        viewBox="0 0 320 72"
        role="img"
        aria-label={`Accumulated trust ${clamped} of 100. Branch thresholds at 40 and 70.`}
        className="mt-3 block h-auto w-full"
      >
        <rect x={x0} y={30} width={span} height={10} fill="#1C2228" />
        <rect x={x0} y={30} width={threshold40 - x0} height={10} fill="#36404A" />
        <rect
          x={threshold40}
          y={30}
          width={threshold70 - threshold40}
          height={10}
          fill="#55616D"
        />
        <rect
          x={threshold70}
          y={30}
          width={x1 - threshold70}
          height={10}
          fill="#C85A32"
          opacity={0.55}
        />
        <rect x={threshold40 - 1} y={24} width={2} height={22} fill="#7C8792" />
        <rect x={threshold70 - 1} y={22} width={2} height={26} fill="#C85A32" />
        <rect
          x={Math.max(x0, Math.min(x1 - 2, marker - 1))}
          y={18}
          width={2}
          height={34}
          fill="#EFECE6"
        />
        <text
          x={x0}
          y={66}
          textAnchor="middle"
          fill="#7C8792"
          fontSize="8"
          fontFamily="monospace"
        >
          0
        </text>
        <text
          x={threshold40}
          y={66}
          textAnchor="middle"
          fill="#A6B0B9"
          fontSize="8"
          fontFamily="monospace"
        >
          40
        </text>
        <text
          x={threshold70}
          y={66}
          textAnchor="middle"
          fill="#E8845E"
          fontSize="8"
          fontFamily="monospace"
        >
          70
        </text>
        <text
          x={x1}
          y={66}
          textAnchor="middle"
          fill="#7C8792"
          fontSize="8"
          fontFamily="monospace"
        >
          100
        </text>
      </svg>

      <div className="mt-2 grid grid-cols-3 gap-1 font-mono text-[8.5px] uppercase tracking-[0.04em]">
        <span className="text-[#A6B0B9]">{ENDING_COPY.trust.low}</span>
        <span className="text-center text-[#C8D1D9]">
          {ENDING_COPY.trust.middle}
        </span>
        <span className="text-right text-[#E8845E]">
          {ENDING_COPY.trust.high}
        </span>
      </div>
    </div>
  );
}

function StatRow({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2.5">
      <dt className="min-w-0 break-words text-[#7C8792]">{label}</dt>
      <dd
        className={`min-w-0 break-words text-right ${
          emphasis ? "font-semibold text-[#E8845E]" : "text-[#EFECE6]"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function StatePanel({
  heading,
  body,
  children,
}: {
  heading: string;
  body: string;
  children: ReactNode;
}) {
  return (
    <main
      id="ending-main" tabIndex={-1}
      className="mx-auto w-full max-w-[1360px] flex-1 border-x border-[#262C33] px-4 py-10 sm:px-6 sm:py-14"
    >
      <section className="w-full max-w-2xl border border-[#262C33] bg-[#13171B] p-5 sm:p-8">
        <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A6B0B9]">
          {heading}
        </h2>
        <p className="mt-4 break-words font-serif text-3xl leading-[1.12] tracking-[-0.01em] text-[#EFECE6] sm:text-4xl">
          {body}
        </p>
        {children}
      </section>
    </main>
  );
}

export interface EndingDossierViewProps {
  initialSessionKey?: string | null;
  epilogue: string;
}

/**
 * Post-Call-05 ending dossier.
 *
 * Read-only client surface for one session. It fetches the summary once,
 * derives every displayed value through `buildEndingView`, and offers a two
 * step memory reset plus the canonical transcript download.
 */
export function EndingDossierView({
  initialSessionKey = null,
  epilogue,
}: EndingDossierViewProps) {
  const router = useRouter();
  const [load, setLoad] = useState<LoadState>({ kind: "loading" });
  const [selectedId, setSelectedId] = useState<EndingDisplayId | null>(null);
  const [resetArmed, setResetArmed] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [status, setStatus] = useState<StatusMessage | null>(null);
  const confirmRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const resolved = resolveSessionKey(initialSessionKey);
    if (!resolved) {
      setLoad({ kind: "no-key", key: null });
      return;
    }

    let active = true;

    const run = async () => {
      try {
        const key = await resolveOwnerKey(resolved);
        if (!active) return;

        const response = await fetch(
          `/api/session/summary?key=${encodeURIComponent(key)}`,
          { cache: "no-store", credentials: "same-origin" },
        );
        const body: unknown = await response.json().catch(() => null);

        if (!active) return;

        if (response.status === 401 || response.status === 403) {
          setLoad({
            kind: "error",
            key,
            message:
              "Session access required. Open the judge dashboard to unlock this session, or start a browser call to establish a zero-login browser session.",
          });
          return;
        }

        if (response.status === 404) {
          setLoad({ kind: "no-key", key });
          return;
        }

        if (!response.ok) {
          setLoad({
            kind: "error",
            key,
            message:
              errorFrom(body) ??
              `${ENDING_COPY.errors.summaryFailed} (${response.status}).`,
          });
          return;
        }

        if (!isSummaryPayload(body)) {
          setLoad({
            kind: "error",
            key,
            message: ENDING_COPY.errors.malformed,
          });
          return;
        }

        const view = buildEndingView({
          session: body.session,
          nodes: body.nodes,
          turns: body.turns,
          events: body.events,
          callState: body.callState,
          epilogue,
        });

        setLoad({ kind: "ready", key, view });
      } catch (cause) {
        if (!active) return;
        setLoad({
          kind: "error",
          key: resolved,
          message:
            cause instanceof Error && cause.message.length > 0
              ? cause.message
              : ENDING_COPY.errors.network,
        });
      }
    };

    void run();

    return () => {
      active = false;
    };
  }, [epilogue, initialSessionKey]);

  useEffect(() => {
    if (!resetArmed) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setResetArmed(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [resetArmed]);

  useEffect(() => {
    if (resetArmed) {
      confirmRef.current?.focus();
    }
  }, [resetArmed]);

  const handleConfirmReset = async (sessionKey: string) => {
    setResetting(true);
    setStatus(null);

    try {
      const response = await fetch("/api/session/reset", {
        method: "POST",
        cache: "no-store",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionKey }),
      });
      const body: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setStatus({
          tone: "error",
          message:
            errorFrom(body) ??
            `${ENDING_COPY.errors.resetFailed} (${response.status}).`,
        });
        setResetting(false);
        return;
      }

      router.push("/call");
    } catch (cause) {
      setStatus({
        tone: "error",
        message:
          cause instanceof Error && cause.message.length > 0
            ? cause.message
            : ENDING_COPY.errors.resetFailed,
      });
      setResetting(false);
    }
  };

  const sessionKeyForHeader =
    load.kind === "ready"
      ? load.key
      : load.kind === "no-key"
        ? load.key
        : load.kind === "error"
          ? load.key
          : null;
  const footerSessionKey = load.kind === "ready" ? load.view.sessionKey : null;

  function renderMain() {
    if (load.kind === "loading") {
      return (
        <StatePanel
          heading={ENDING_COPY.status.loading}
          body={ENDING_COPY.states.loading}
        >
          <div aria-hidden="true" className="mt-6 h-2 w-full bg-[#1C2228]">
            <div className="h-full w-1/3 bg-[#C85A32]" />
          </div>
          <p role="status" className="sr-only">
            {ENDING_COPY.states.loading}
          </p>
        </StatePanel>
      );
    }

    if (load.kind === "no-key") {
      const candidateKey = load.key;
      return (
        <StatePanel
          heading="NO COMPLETED CASE"
          body={ENDING_COPY.states.noCase}
        >
          <p className="mt-4 break-words font-display text-sm leading-[1.6] text-[#B8C1CA]">
            {candidateKey
              ? ENDING_COPY.states.notFoundHelp
              : ENDING_COPY.states.noCaseHelp}
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <a href="/call" className={BUTTON_PRIMARY}>
              {ENDING_COPY.states.callCta}
            </a>
            {candidateKey ? (
              <a
                href={`/judge?session=${encodeURIComponent(candidateKey)}`}
                className={BUTTON_SECONDARY}
              >
                {ENDING_COPY.states.judgeCta}
              </a>
            ) : null}
          </div>
        </StatePanel>
      );
    }

    if (load.kind === "error") {
      const candidateKey = load.key;
      return (
        <StatePanel
          heading={ENDING_COPY.states.errorTitle}
          body={load.message}
        >
          <div className="mt-6 flex flex-col gap-3">
            <a href="/call" className={BUTTON_PRIMARY}>
              {ENDING_COPY.states.callCta}
            </a>
            {candidateKey ? (
              <a
                href={`/judge?session=${encodeURIComponent(candidateKey)}`}
                className={BUTTON_SECONDARY}
              >
                {ENDING_COPY.states.judgeCta}
              </a>
            ) : null}
          </div>
        </StatePanel>
      );
    }

    const { view, key } = load;
    const returnHref = `/call?session=${encodeURIComponent(key)}`;

    if (view.chapter < 5) {
      const progress = Math.max(0, Math.min(100, (view.chapter / 5) * 100));
      return (
        <main
          id="ending-main" tabIndex={-1}
          className="mx-auto w-full max-w-[1360px] flex-1 border-x border-[#262C33] px-4 py-10 sm:px-6 sm:py-14"
        >
          <section className="w-full max-w-2xl border border-[#262C33] bg-[#13171B] p-5 sm:p-8">
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A6B0B9]">
              {ENDING_COPY.states.incompleteTitle}
            </h2>
            <p className="mt-4 break-words font-serif text-3xl leading-[1.12] tracking-[-0.01em] text-[#EFECE6] sm:text-4xl">
              Chapter {view.chapter} of 5.
            </p>
            <p className="mt-3 break-words font-display text-sm leading-[1.6] text-[#B8C1CA]">
              {ENDING_COPY.states.incompleteBody}
            </p>

            <div className="mt-6">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.08em]">
                <span className="text-[#A6B0B9]">
                  {chapterName(view.chapter)}
                </span>
                <span className="text-[#EFECE6]">{view.chapter} / 5</span>
              </div>
              <div
                role="progressbar"
                aria-label="Chapter progress"
                aria-valuemin={0}
                aria-valuemax={5}
                aria-valuenow={view.chapter}
                className="mt-2 h-2 w-full bg-[#1C2228]"
              >
                <div
                  style={{ width: `${progress}%` }}
                  className="h-full bg-[#C85A32]"
                />
              </div>
            </div>

            <dl className="mt-6 divide-y divide-[#262C33] border-y border-[#262C33] font-mono text-xs">
              <StatRow
                label={ENDING_COPY.record.chapter}
                value={`${view.chapter} / 5`}
                emphasis
              />
              <StatRow
                label={ENDING_COPY.record.trust}
                value={`${view.trust} / 100`}
              />
              <StatRow
                label={ENDING_COPY.record.nodes}
                value={padCount(view.nodeCount)}
              />
            </dl>

            <div className="mt-6">
              <a href={returnHref} className={BUTTON_PRIMARY}>
                {ENDING_COPY.states.incompleteCta}
              </a>
            </div>
            <p className="mt-3 break-all font-mono text-[9.5px] text-[#7C8792]">
              {ENDING_COPY.header.session}: {view.sessionKey}
            </p>
          </section>
        </main>
      );
    }

    const activeId = selectedId ?? view.branch.id;
    const displayedBranch =
      view.branches.find((branch) => branch.id === activeId) ?? view.branch;
    const selectedIsAchieved = displayedBranch.id === view.branch.id;
    const isPreview = !selectedIsAchieved;
    const showEvidence = view.delivered && selectedIsAchieved;
    const banner = view.delivered
      ? isPreview
        ? ENDING_COPY.banner.deliveredPreview
        : null
      : view.branch.projected
        ? isPreview
          ? ENDING_COPY.banner.projectedOnly
          : ENDING_COPY.banner.projectedBranch
        : isPreview
          ? ENDING_COPY.banner.projectedOnly
          : ENDING_COPY.banner.undelivered;
    const statusLine = view.delivered
      ? ENDING_COPY.status.archived
      : view.branch.projected
        ? ENDING_COPY.status.projected
        : ENDING_COPY.status.undelivered;
    // Colophon caption follows the same delivered / projected / undelivered
    // status split as the status line above. ASCII only.
    const colophonCaption = view.delivered
      ? "CASE ARCHIVED / ROTARY-04"
      : view.branch.projected
        ? "CASE PROJECTED / ROTARY-04"
        : "ENDING NOT DELIVERED / ROTARY-04";
    const durationLabel =
      view.chapter === 5
        ? ENDING_COPY.stats.duration
        : ENDING_COPY.stats.lastDuration;
    const transcriptHref = `/api/session/transcript?key=${encodeURIComponent(
      view.sessionKey,
    )}`;
    const dossierHref = `/api/session/dossier?key=${encodeURIComponent(
      view.sessionKey,
    )}`;

    return (
      <main
        id="ending-main" tabIndex={-1}
        className="mx-auto w-full max-w-[1360px] flex-1 border-x border-[#262C33]"
      >
        <div className="border-b border-[#262C33] bg-[#13171B]">
          <div className="flex flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
            <p
              role="status"
              className="min-w-0 break-words font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A6B0B9]"
            >
              {statusLine}
            </p>

            <div
              role="group"
              aria-label={ENDING_COPY.branch.group}
              className="grid w-full grid-cols-1 border border-[#262C33] bg-[#111417] sm:w-auto sm:grid-cols-3"
            >
              {view.branches.map((branch) => {
                const pressed = branch.id === activeId;
                const marker = branch.delivered
                  ? ENDING_COPY.branch.yourEnding
                  : view.delivered
                    ? ENDING_COPY.branch.preview
                    : branch.projected
                      ? ENDING_COPY.branch.projected
                      : ENDING_COPY.branch.undelivered;

                return (
                  <button
                    key={branch.id}
                    type="button"
                    aria-pressed={pressed}
                    title={branch.title}
                    onClick={() => setSelectedId(branch.id)}
                    className={`relative min-h-[52px] min-w-0 border-b border-[#262C33] px-3 py-2 text-left font-mono transition-colors last:border-b-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C85A32] sm:border-b-0 sm:border-r sm:last:border-r-0 ${
                      pressed
                        ? "bg-[#1C2228] text-[#EFECE6]"
                        : "text-[#A6B0B9] hover:bg-[#151A1F] hover:text-[#EFECE6]"
                    }`}
                  >
                    {pressed ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-[2px] bg-[#C85A32]"
                      />
                    ) : null}
                    <span className="block break-words text-[10.5px] uppercase tracking-[0.08em]">
                      {branch.code} ({ENDING_COPY.branchDescriptor[branch.id]})
                    </span>
                    <span className="mt-0.5 block break-words text-[10px] normal-case tracking-normal text-[#C8D1D9]">
                      {branch.title}
                    </span>
                    <span
                      className={`mt-1 block text-[9px] uppercase tracking-[0.08em] ${
                        branch.delivered
                          ? "text-[#E8845E]"
                          : pressed
                            ? "text-[#EFECE6]"
                            : "text-[#A6B0B9]"
                      }`}
                    >
                      {marker}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {banner ? (
          <div
            role="status"
            aria-live="polite"
            className="border-b border-[#C85A32] bg-[#1B1310]"
          >
            <p className="px-4 py-2 font-mono text-[11px] leading-[1.5] text-[#E8845E] break-words sm:px-6">
              {banner}
            </p>
          </div>
        ) : null}

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <section
            aria-labelledby="ending-summary-heading"
            className="min-w-0 border-b border-[#262C33] p-5 sm:p-6 lg:col-span-4 lg:border-b-0 lg:border-r"
          >
            <h2
              id="ending-summary-heading"
              className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A6B0B9]"
            >
              {ENDING_COPY.columns.summary}
            </h2>

            <p className="mt-5 inline-block border-l-2 border-[#C85A32] pl-3 font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#EFECE6] break-words">
              {displayedBranch.code} ({ENDING_COPY.branchDescriptor[displayedBranch.id]}) //{" "}
              {displayedBranch.delivered
                ? ENDING_COPY.branch.yourEnding
                : view.delivered
                  ? ENDING_COPY.branch.preview
                  : displayedBranch.projected
                    ? ENDING_COPY.branch.projected
                    : ENDING_COPY.branch.undelivered}
            </p>

            <p className="mt-4 break-words font-serif text-4xl leading-[1.05] tracking-[-0.02em] text-[#EFECE6] sm:text-5xl">
              {displayedBranch.title}
            </p>

            <p className="mt-5 min-w-0 break-words font-mono text-[11px] uppercase tracking-[0.06em] text-[#A6B0B9]">
              <span className="text-[#7C8792]">
                {ENDING_COPY.branch.condition}:
              </span>{" "}
              <span className="text-[#EFECE6]">
                {displayedBranch.condition}
              </span>
            </p>

            <p className="mt-4 break-words font-display text-sm leading-[1.68] text-[#B8C1CA]">
              {displayedBranch.summary}
            </p>

            {isPreview ? (
              <p className="mt-5 border-l-2 border-[#C85A32] pl-3 font-mono text-[10.5px] leading-[1.6] text-[#E8845E] break-words">
                {view.delivered
                  ? "Preview branches show the condition and the canonical branch text only."
                  : ENDING_COPY.banner.projectedOnly}
              </p>
            ) : (
              <>
                <TrustGauge trust={view.trust} />

                <dl className="mt-6 divide-y divide-[#262C33] border-y border-[#262C33] font-mono text-xs">
                  <StatRow
                    label={durationLabel}
                    value={
                      view.callDuration ?? ENDING_COPY.stats.notMeasured
                    }
                  />
                  <StatRow
                    label={ENDING_COPY.stats.nodes}
                    value={padCount(view.nodeCount)}
                  />
                  <StatRow
                    label={ENDING_COPY.stats.bargeIn}
                    value={padCount(view.bargeInCount)}
                  />
                  <StatRow
                    label={ENDING_COPY.stats.verdict}
                    value={`${displayedBranch.code} // ${displayedBranch.title}`}
                    emphasis
                  />
                </dl>
              </>
            )}
          </section>

          <section
            aria-labelledby="ending-evidence-heading"
            className="min-w-0 border-b border-[#262C33] p-5 sm:p-6 lg:col-span-4 lg:border-b-0 lg:border-r"
          >
            <h2
              id="ending-evidence-heading"
              className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A6B0B9]"
            >
              {ENDING_COPY.columns.evidence}
            </h2>
            <p className="mt-2 break-words font-mono text-[10px] uppercase tracking-[0.1em] text-[#7C8792]">
              {ENDING_COPY.branch.evidenceCaption}
            </p>

            {showEvidence ? (
              view.evidence.length > 0 ? (
                <div className="mt-5 space-y-3">
                  {view.evidence.map((item) => (
                    <article
                      key={item.id}
                      className="min-w-0 border border-[#262C33] bg-[#14191E] p-4"
                    >
                      <div className="break-words font-mono text-xs font-semibold text-[#EFECE6]">
                        {item.header}
                      </div>
                      <blockquote className="mt-2.5 break-words font-mono text-xs leading-[1.65] text-[#C8D1D9]">
                        &ldquo;{item.quote}&rdquo;
                      </blockquote>
                      <div className="mt-3 break-words border-t border-[#262C33] pt-2.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#7C8792]">
                        {item.meta}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-5 border border-[#262C33] bg-[#14191E] px-3 py-4 font-mono text-[11px] leading-[1.6] text-[#7C8792] break-words">
                  {ENDING_COPY.evidence.empty}
                </p>
              )
            ) : (
              <p className="mt-5 border border-[#262C33] bg-[#14191E] px-3 py-4 font-mono text-[11px] leading-[1.6] text-[#7C8792] break-words">
                {view.delivered
                  ? ENDING_COPY.evidence.deliveredOnly
                  : ENDING_COPY.evidence.undelivered}
              </p>
            )}

            <p className="mt-6 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#7C8792]">
              {ENDING_COPY.evidence.note}
            </p>
          </section>

          <section
            aria-labelledby="ending-epilogue-heading"
            className="min-w-0 p-5 sm:p-6 lg:col-span-4"
          >
            <h2
              id="ending-epilogue-heading"
              className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A6B0B9]"
            >
              {ENDING_COPY.columns.epilogue}
            </h2>
            <p className="mt-2 break-words font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#E8845E]">
              {ENDING_COPY.epilogue.label}
            </p>

            <blockquote className="mt-4 break-words border border-[#262C33] bg-[#13171B] p-4 font-display text-sm leading-[1.7] text-[#C8D1D9]">
              {view.epilogue}
            </blockquote>

            {/* Colophon only. Still image, no video, no farewell copy. */}
            <div className="mt-4">
              <MisdialMascotStage
                variant="colophon"
                caption={colophonCaption}
                motion="none"
                className="w-20 sm:w-24"
              />
            </div>

            <p className="mt-2 break-words font-mono text-[9.5px] leading-[1.6] text-[#7C8792]">
              {ENDING_COPY.epilogue.caption}
            </p>

            <div className="mt-6 space-y-3 border-t border-[#262C33] pt-5">
              <a href={transcriptHref} className={BUTTON_PRIMARY}>
                <FileText
                  aria-hidden="true"
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                />
                <span>{ENDING_COPY.actions.transcript}</span>
              </a>
              <a href={dossierHref} className={BUTTON_SECONDARY}>
                <Download
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-[#A6B0B9]"
                  strokeWidth={1.75}
                />
                <span>{ENDING_COPY.actions.dossier}</span>
              </a>
              <p className="break-words font-mono text-[9.5px] leading-[1.6] text-[#7C8792]">
                {ENDING_COPY.actions.dossierNote}
              </p>
            </div>

            <div className="mt-5 border-t border-[#262C33] pt-5">
              {resetArmed ? (
                <div
                  role="group"
                  aria-label="Confirm memory reset"
                  className="flex flex-col gap-2"
                >
                  <button
                    ref={confirmRef}
                    type="button"
                    onClick={() => void handleConfirmReset(view.sessionKey)}
                    disabled={resetting}
                    aria-busy={resetting}
                    className={BUTTON_DANGER}
                  >
                    <RotateCcw
                      aria-hidden="true"
                      className="h-3.5 w-3.5"
                      strokeWidth={1.75}
                    />
                    <span>
                      {resetting
                        ? "Resetting"
                        : ENDING_COPY.actions.confirmReset}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetArmed(false)}
                    disabled={resetting}
                    className={BUTTON_SECONDARY}
                  >
                    {ENDING_COPY.actions.cancel}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setStatus(null);
                    setResetArmed(true);
                  }}
                  disabled={resetting}
                  className={BUTTON_SECONDARY}
                >
                  <RotateCcw
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-[#A6B0B9]"
                    strokeWidth={1.75}
                  />
                  <span>{ENDING_COPY.actions.reset}</span>
                </button>
              )}

              <p className="mt-2 break-words font-mono text-[9.5px] leading-[1.6] text-[#7C8792]">
                {ENDING_COPY.actions.resetNote}
              </p>

              {status ? (
                <p
                  role="status"
                  aria-live="polite"
                  className={`mt-3 break-words border-l-2 px-3 py-2 font-mono text-[10.5px] leading-[1.5] ${
                    status.tone === "error"
                      ? "border-[#C85A32] bg-[#251411] text-[#E8845E]"
                      : "border-[#36404A] bg-[#13171B] text-[#EFECE6]"
                  }`}
                >
                  {status.message}
                </p>
              ) : null}
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <div className="obo-hairline-grid flex min-h-screen flex-col bg-[#111417] text-[#EFECE6] selection:bg-[#C85A32]/30 selection:text-[#EFECE6]">
      <h1 className="sr-only">{ENDING_COPY.pageTitle}</h1>

      <a
        href="#ending-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:inline-flex focus:min-h-[40px] focus:items-center focus:border focus:border-[#C85A32] focus:bg-[#1B1310] focus:px-4 focus:font-mono focus:text-[10px] focus:uppercase focus:tracking-[0.12em] focus:text-[#EFECE6] focus:outline-2 focus:outline-offset-2 focus:outline-[#EFECE6]"
      >
        {ENDING_COPY.skipLink}
      </a>

      <header className="sticky top-0 z-40 border-b border-[#262C33] bg-[#111417]">
        <div className="mx-auto flex h-14 w-full max-w-[1360px] items-center justify-between gap-3 border-x border-[#262C33] px-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <a
              href="/"
              aria-label="Off by One home"
              className="inline-flex shrink-0 items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C85A32]"
            >
              <OffByOneLogo
                variant="compact"
                theme="dark"
                size={24}
                interactive={false}
              />
            </a>
            <span className="hidden min-w-0 truncate font-mono text-[10px] uppercase tracking-[0.12em] text-[#7C8792] sm:inline">
              / {ENDING_COPY.header.eyebrow}
            </span>
          </div>

          {sessionKeyForHeader ? (
            <span className="flex min-w-0 items-center gap-2">
              <span className="hidden font-mono text-[9px] uppercase tracking-[0.12em] text-[#7C8792] md:inline">
                {ENDING_COPY.header.session}
              </span>
              <code
                title={sessionKeyForHeader}
                className="block max-w-[150px] truncate font-mono text-[10px] text-[#A6B0B9] sm:max-w-[240px]"
              >
                {sessionKeyForHeader}
              </code>
            </span>
          ) : (
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#7C8792]">
              NO SESSION
            </span>
          )}
        </div>
      </header>

      {renderMain()}

      <footer className="border-t border-[#262C33] bg-[#0E1114]">
        <div className="mx-auto flex w-full max-w-[1360px] flex-wrap items-center justify-between gap-3 border-x border-[#262C33] px-4 py-3 font-mono text-[10px] uppercase tracking-[0.08em] text-[#7C8792] sm:px-6">
          <span className="min-w-0 break-words">
            {ENDING_COPY.footer.disclosure}
          </span>
          {footerSessionKey ? (
            <span className="min-w-0 break-all">
              {ENDING_COPY.header.session}: {footerSessionKey}
            </span>
          ) : null}
        </div>
      </footer>
    </div>
  );
}

export default EndingDossierView;

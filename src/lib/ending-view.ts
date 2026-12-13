/**
 * Pure presentation mapping for the post-Call-05 ending dossier.
 *
 * The mapper never reads the database, the clock or the environment. Callers
 * pass the stored session, memory nodes, turns, judge events and call state,
 * plus the canonical epilogue text. Everything the dossier shows is derived
 * from those values.
 *
 * Rules enforced here:
 * - An ending is delivered only when the branch was stored AND the flag says
 *   it was delivered.
 * - `resolveEnding` is used for a projection only when no branch was stored.
 * - Evidence comes from real memory nodes. Nothing is synthesized.
 */

import { endingFor, resolveEnding } from "./state-machine";
import type {
  CallStateRecord,
  JudgeEvent,
  MemoryNode,
  SessionRecord,
  Turn,
} from "./types";

export type EndingDisplayId = "high_trust" | "middle" | "low_trust";

export interface EndingEvidence {
  id: string;
  kind: string;
  header: string;
  quote: string;
  meta: string;
}

export interface EndingBranchView {
  id: EndingDisplayId;
  code: "BRANCH A" | "BRANCH B" | "BRANCH C";
  title: string;
  condition: string;
  summary: string;
  delivered: boolean;
  projected: boolean;
}

export interface EndingView {
  sessionKey: string;
  chapter: number;
  trust: number;
  factCount: number;
  delivered: boolean;
  branch: EndingBranchView;
  branches: EndingBranchView[];
  evidence: EndingEvidence[];
  callDuration: string | null;
  nodeCount: number;
  bargeInCount: number;
  epilogue: string;
}

export const ENDING_BRANCH_ORDER: EndingDisplayId[] = [
  "high_trust",
  "middle",
  "low_trust",
];

const MAX_EVIDENCE = 6;

const BRANCH_CODE: Record<EndingDisplayId, EndingBranchView["code"]> = {
  high_trust: "BRANCH A",
  middle: "BRANCH B",
  low_trust: "BRANCH C",
};

const BRANCH_CONDITION: Record<EndingDisplayId, string> = {
  high_trust: "TRUST >= 70 AND FACT_COUNT >= 3",
  middle: "40 <= TRUST < 70 OR FACT_COUNT < 3",
  low_trust: "TRUST < 40",
};

function confidenceOf(node: MemoryNode): number {
  return Number.isFinite(node.confidence) ? node.confidence : 0;
}

function branchView(
  id: EndingDisplayId,
  delivered: boolean,
  projected: boolean,
): EndingBranchView {
  const ending = endingFor(id);
  return {
    id,
    code: BRANCH_CODE[id],
    title: ending.title,
    condition: BRANCH_CONDITION[id],
    summary: ending.description,
    delivered,
    projected,
  };
}

/** Highest confidence first, capped at six records. Ties follow node id. */
function cleanVerbatim(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length < 2) return trimmed;
  const first = trimmed.charAt(0);
  const last = trimmed.charAt(trimmed.length - 1);
  if (
    (first === '"' && last === '"') ||
    (first === "'" && last === "'") ||
    (first === "\u201c" && last === "\u201d") ||
    (first === "\u2018" && last === "\u2019")
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function evidenceFor(nodes: MemoryNode[]): EndingEvidence[] {
  return nodes
    .map((node) => ({ node, confidence: confidenceOf(node) }))
    .sort(
      (left, right) =>
        right.confidence - left.confidence || left.node.id - right.node.id,
    )
    .slice(0, MAX_EVIDENCE)
    .map(({ node, confidence }) => ({
      id: String(node.id),
      kind: node.kind,
      header: `${node.kind}: ${node.summary}`,
      quote: cleanVerbatim(node.verbatim),
      meta: `CH. ${node.chapter} | CONFIDENCE ${confidence.toFixed(2)}`,
    }));
}

/** mm:ss from call start to the last call-state update, or null if unknown. */
export function formatCallDuration(
  startedAt: string | null,
  updatedAt: string | null,
): string | null {
  if (!startedAt || !updatedAt) return null;

  const start = Date.parse(startedAt);
  const end = Date.parse(updatedAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return null;
  }

  const totalSeconds = Math.floor((end - start) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(
    2,
    "0",
  )}`;
}

export function buildEndingView(args: {
  session: SessionRecord;
  nodes: MemoryNode[];
  turns: Turn[];
  events: JudgeEvent[];
  callState: CallStateRecord | null;
  epilogue: string;
}): EndingView {
  const { session, nodes, events, callState, epilogue } = args;

  const delivered =
    session.flags.endingDelivered === true && session.endingBranch !== null;
  const projected = session.endingBranch === null;
  const resolvedId: EndingDisplayId =
    session.endingBranch ?? resolveEnding(session.trust, session.flags.factCount);

  const branches = ENDING_BRANCH_ORDER.map((id) =>
    branchView(
      id,
      delivered && id === resolvedId,
      projected && id === resolvedId,
    ),
  );

  const branch = branches.find((item) => item.id === resolvedId) ?? branches[0];

  return {
    sessionKey: session.sessionKey,
    chapter: session.chapter,
    trust: session.trust,
    factCount: session.flags.factCount,
    delivered,
    branch,
    branches,
    evidence: evidenceFor(nodes),
    callDuration: callState
      ? formatCallDuration(callState.startedAt, callState.updatedAt)
      : null,
    nodeCount: nodes.length,
    bargeInCount: events.filter((event) => event.type === "barge_in").length,
    epilogue,
  };
}

/**
 * Async memory extraction sidecar.
 *
 * Every completed turn runs through this module in the background. It must
 * never block or break the spoken path, so extractTurn never throws and falls
 * back to a deterministic heuristic when the structured LLM call fails.
 */

import { z } from "zod";
import type {
  ChapterNumber,
  MemoryKind,
  MemoryNodeInput,
  SessionFlags,
  SessionRecord,
} from "../lib/types";
import { completeJson } from "./llm";

export interface ExtractionResult {
  nodes: Omit<MemoryNodeInput, "sessionKey">[];
  trustDelta: number;
  callerName: string | null;
  flags: Partial<Pick<SessionFlags, "opinionCaptured" | "calmed" | "escalated">>;
  rationale: string;
}

const MEMORY_KINDS = ["person", "place", "promise", "contradiction", "object"] as const;

const nodeSchema = z.object({
  // Accepted as a string so one unexpected kind does not reject the whole
  // payload. cleanNode drops anything outside MEMORY_KINDS.
  kind: z.string(),
  summary: z.string().min(1).max(180),
  verbatim: z.string().min(1).max(400),
  confidence: z.number().min(0).max(1).optional(),
});

const extractionSchema = z.object({
  nodes: z.array(nodeSchema).max(3).default([]),
  trustDelta: z.number().min(-15).max(15).default(0),
  callerName: z.string().max(80).nullable().default(null),
  flags: z
    .object({
      opinionCaptured: z.boolean().optional(),
      calmed: z.boolean().optional(),
      escalated: z.boolean().optional(),
    })
    .default({}),
  rationale: z.string().max(500).default(""),
});

type RawExtraction = z.infer<typeof extractionSchema>;

const EXTRACTION_SYSTEM = [
  "You are the memory sidecar for a serialized voice fiction called Off by One.",
  "Read one caller turn and one Mira reply. Return strict JSON only, no prose and no code fences.",
  "Extract at most 3 durable memory nodes. A node must be a concrete detail the caller would expect Mira to remember later.",
  "Allowed kinds: person, place, promise, contradiction, object.",
  "person is only for a named person, including the caller's first name.",
  "place is a concrete location, object is a concrete thing, promise is a commitment either side made, contradiction is a conflict with an earlier fact.",
  "Use the caller's own words for verbatim, trimmed but not paraphrased. Summary is one short line in third person.",
  "trustDelta is an integer from -15 to 15. Warmth, honesty and shared detail raise trust; hostility, threats and evasion lower it.",
  "callerName is the caller's first name if they stated it, otherwise null. Do not guess.",
  "flags.opinionCaptured is true when the caller gave an honest opinion or judgment.",
  "flags.calmed is true when the caller de-escalated or soothed Mira. flags.escalated is true when the caller became hostile or pressured her.",
  "rationale is one short sentence explaining the trust delta.",
  "Return exactly this shape:",
  '{"nodes":[{"kind":"person","summary":"...","verbatim":"...","confidence":0.9}],"trustDelta":0,"callerName":null,"flags":{"opinionCaptured":false,"calmed":false,"escalated":false},"rationale":"..."}',
].join("\n");

function emptyResult(rationale: string): ExtractionResult {
  return { nodes: [], trustDelta: 0, callerName: null, flags: {}, rationale };
}

function clampTrustDelta(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-15, Math.min(15, Math.round(value)));
}

function cleanNode(
  node: z.infer<typeof nodeSchema>,
  chapter: ChapterNumber,
): Omit<MemoryNodeInput, "sessionKey"> | null {
  if (!(MEMORY_KINDS as readonly string[]).includes(node.kind)) return null;
  const summary = node.summary.trim();
  const verbatim = node.verbatim.trim();
  if (!summary || !verbatim) return null;
  const confidence =
    typeof node.confidence === "number" ? Math.max(0, Math.min(1, node.confidence)) : 0.6;
  return {
    kind: node.kind as MemoryKind,
    summary: summary.slice(0, 180),
    verbatim: verbatim.slice(0, 400),
    chapter,
    confidence,
  };
}

function normalize(raw: RawExtraction, chapter: ChapterNumber): ExtractionResult {
  const nodes = raw.nodes
    .slice(0, 3)
    .map((node) => cleanNode(node, chapter))
    .filter((node): node is Omit<MemoryNodeInput, "sessionKey"> => node !== null);

  const callerName = raw.callerName?.trim().slice(0, 80) || null;
  const flags: ExtractionResult["flags"] = {};
  if (raw.flags.opinionCaptured === true) flags.opinionCaptured = true;
  if (raw.flags.calmed === true) flags.calmed = true;
  if (raw.flags.escalated === true) flags.escalated = true;

  return {
    nodes,
    trustDelta: clampTrustDelta(raw.trustDelta),
    callerName,
    flags,
    rationale: raw.rationale.trim().slice(0, 500) || "extraction complete",
  };
}

const NAME_STOPWORDS = new Set([
  "fine",
  "good",
  "okay",
  "ok",
  "sorry",
  "here",
  "not",
  "just",
  "really",
  "tired",
  "sure",
  "glad",
  "afraid",
  "trying",
  "going",
  "looking",
  "calling",
  "listening",
  "still",
]);

function titleCase(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function detectCallerName(text: string): string | null {
  const patterns = [
    /\bmy name is\s+([A-Za-z][A-Za-z'-]{1,30})/i,
    /\bi(?:'m| am)\s+([A-Z][A-Za-z'-]{1,30})\b/,
    /\bcall me\s+([A-Za-z][A-Za-z'-]{1,30})/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const candidate = match?.[1]?.trim();
    if (!candidate) continue;
    if (NAME_STOPWORDS.has(candidate.toLowerCase())) continue;
    return titleCase(candidate);
  }
  return null;
}

const PLACE_WORDS = [
  "house",
  "kitchen",
  "town",
  "door",
  "porch",
  "street",
  "beach",
  "store",
  "shop",
  "yard",
  "room",
  "harbor",
  "dock",
  "church",
  "cemetery",
  "station",
  "cafe",
  "office",
];

const OBJECT_WORDS = [
  "box",
  "letter",
  "note",
  "phone",
  "landline",
  "photo",
  "picture",
  "key",
  "paper",
  "mug",
  "card",
  "book",
  "coat",
  "ring",
  "watch",
  "file",
  "envelope",
  "desk",
  "mailbox",
  "radio",
  "tape",
];

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function concreteDetailNode(
  text: string,
  chapter: ChapterNumber,
): Omit<MemoryNodeInput, "sessionKey"> | null {
  const sentences = splitSentences(text);
  for (const sentence of sentences) {
    const lowered = sentence.toLowerCase();
    const place = PLACE_WORDS.find((word) => new RegExp(`\\b${word}\\b`).test(lowered));
    if (place) {
      return {
        kind: "place",
        summary: `Caller mentioned the ${place}.`,
        verbatim: sentence.slice(0, 400),
        chapter,
        confidence: 0.6,
      };
    }
    const object = OBJECT_WORDS.find((word) => new RegExp(`\\b${word}\\b`).test(lowered));
    if (object) {
      return {
        kind: "object",
        summary: `Caller mentioned the ${object}.`,
        verbatim: sentence.slice(0, 400),
        chapter,
        confidence: 0.6,
      };
    }
  }
  return null;
}

function heuristicExtraction(args: {
  callerText: string;
  chapter: ChapterNumber;
}): ExtractionResult {
  const text = args.callerText.trim();
  const nodes: Omit<MemoryNodeInput, "sessionKey">[] = [];
  const flags: ExtractionResult["flags"] = {};

  const name = detectCallerName(text);
  if (name) {
    const nameSentence =
      splitSentences(text).find((sentence) => sentence.toLowerCase().includes(name.toLowerCase())) ??
      text.slice(0, 240);
    nodes.push({
      kind: "person",
      summary: `${name} is the caller's first name.`,
      verbatim: nameSentence.slice(0, 400),
      chapter: args.chapter,
      confidence: 0.9,
    });
  }

  const opinion = /\b(i think|i believe|honestly|in my opinion|to me|i feel)\b/i.test(text);
  if (opinion) flags.opinionCaptured = true;

  const calm = /\b(calm|okay|alright|breathe|slow down|it's fine|it is fine|i understand|take your time|easy)\b/i.test(
    text,
  );
  const escalated = /\b(angry|furious|upset|hurry|shut up|leave me alone|get out|stop it|idiot|stupid)\b/i.test(
    text,
  );
  if (calm) flags.calmed = true;
  if (escalated) flags.escalated = true;

  const detail = concreteDetailNode(text, args.chapter);
  if (detail) nodes.push(detail);

  let delta = 0;
  if (name) delta += 4;
  if (opinion) delta += 3;
  if (detail) delta += 1;
  if (calm) delta += 2;
  if (escalated) delta -= 5;
  if (!name && !opinion && !detail && !calm && !escalated && text.length > 0) delta += 1;

  const rationaleParts: string[] = ["heuristic"];
  if (name) rationaleParts.push(`name=${name}`);
  if (opinion) rationaleParts.push("opinion");
  if (calm) rationaleParts.push("calmed");
  if (escalated) rationaleParts.push("escalated");
  if (detail) rationaleParts.push(`detail=${detail.kind}`);

  return {
    nodes: nodes.slice(0, 3),
    trustDelta: clampTrustDelta(delta),
    callerName: name,
    flags,
    rationale: rationaleParts.join("; "),
  };
}

export async function extractTurn(args: {
  session: SessionRecord;
  callerText: string;
  miraText: string;
  chapter: ChapterNumber;
  signal?: AbortSignal;
}): Promise<ExtractionResult> {
  const callerText = args.callerText.trim().slice(0, 1_500);
  if (!callerText) return emptyResult("empty caller turn");

  try {
    const user = [
      `Chapter: ${args.chapter}`,
      `Caller name on file: ${args.session.callerName ?? "unknown"}`,
      `Trust: ${args.session.trust}`,
      `Caller said: ${callerText}`,
      `Mira replied: ${args.miraText.trim().slice(0, 1_500) || "(no reply)"}`,
    ].join("\n");

    const raw = await completeJson<unknown>({
      system: EXTRACTION_SYSTEM,
      user,
      signal: args.signal,
    });
    const parsed = extractionSchema.parse(raw);
    return normalize(parsed, args.chapter);
  } catch {
    try {
      return heuristicExtraction({ callerText, chapter: args.chapter });
    } catch {
      return emptyResult("extraction unavailable");
    }
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/api-rate-limit";
import { authorizeSession } from "@/lib/auth-guard";
import { loadConfig } from "@/lib/config";
import {
  addMemoryNode,
  addTurn,
  getOrCreateSession,
  listMemoryNodes,
  listRecentTurns,
  recordEvent,
  saveSession,
} from "@/lib/db";
import {
  advanceIfEligible,
  applyTrustDelta,
  endingFor,
  gatesFor,
  resolveEnding,
} from "@/lib/state-machine";
import { recordLatency } from "@/lib/telemetry";
import { streamMiraReply, llmMode, type LlmMessage } from "@/server/llm";
import { extractTurn } from "@/server/extraction";
import { STALL_LINES, buildSystemPrompt } from "@/server/prompts";
import { CHAPTER_TITLES, type EndingResult } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const bodySchema = z.object({
  sessionKey: z.string().min(1).max(200),
  text: z.string().min(1).max(1000),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400, headers: NO_STORE },
    );
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "sessionKey and a non-empty text line are required." },
      { status: 400, headers: NO_STORE },
    );
  }

  const { sessionKey, text } = parsed.data;
  const startedAt = Date.now();

  const config = loadConfig();
  const auth = authorizeSession(
    request,
    sessionKey,
    config.sessionCookieSecret,
    config.judgeAccessKey,
  );
  if (!auth.ok) {
    return NextResponse.json(auth.body, {
      status: auth.status,
      headers: NO_STORE,
    });
  }

  const limited = enforceRateLimit(
    request,
    "/api/simulate/turn",
    sessionKey,
    30,
    60_000,
  );
  if (limited) return limited;

  try {
    const session = getOrCreateSession(sessionKey);
    const chapter = session.chapter;

    addTurn({ sessionKey, chapter, role: "caller", text });

    const recent = listRecentTurns(sessionKey, 12).sort((a, b) => a.id - b.id);
    const messages: LlmMessage[] = recent.map((turn) => ({
      role: turn.role === "caller" ? "user" : "assistant",
      content: turn.text,
    }));
    const system = buildSystemPrompt({
      chapter,
      session,
      nodes: listMemoryNodes(sessionKey),
      recentTurns: recent,
    });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    const streamStartedAt = Date.now();
    let ttftMs: number | null = null;
    let reply = "";
    let usedStall = false;

    try {
      for await (const chunk of streamMiraReply({
        system,
        messages,
        signal: controller.signal,
        maxTokens: 220,
      })) {
        if (ttftMs === null) {
          ttftMs = Date.now() - streamStartedAt;
        }
        reply += chunk;
      }
    } catch {
      // Keep any partial text. The fallback below covers an empty stream.
    } finally {
      clearTimeout(timeout);
    }

    reply = reply.trim();
    if (!reply) {
      const stalls = STALL_LINES[chapter] ?? [];
      reply =
        stalls[0] ??
        "Sorry, this old landline dropped for a second. Say that again?";
      usedStall = true;
    }

    const streamDoneAt = Date.now();
    addTurn({
      sessionKey,
      chapter,
      role: "mira",
      text: reply,
      ttftMs,
      ttsFirstByteMs: 0,
      totalTurnMs: streamDoneAt - startedAt,
    });

    const extraction = await extractTurn({
      session,
      callerText: text,
      miraText: reply,
      chapter,
      signal: AbortSignal.timeout(3500),
    });

    for (const node of extraction.nodes) {
      const saved = addMemoryNode({ sessionKey, ...node });
      recordEvent(
        sessionKey,
        "memory_node",
        `${saved.kind}: ${saved.summary}`,
      );
    }

    let next = applyTrustDelta(session, extraction.trustDelta);

    if (!next.callerName && extraction.callerName) {
      next.callerName = extraction.callerName;
      recordEvent(
        sessionKey,
        "caller_name",
        `caller_name = ${extraction.callerName}`,
      );
    }

    next.flags = {
      ...next.flags,
      ...extraction.flags,
    };

    const allNodes = listMemoryNodes(sessionKey);
    next.flags.factCount = allNodes.filter(
      (node) => node.kind !== "person" && node.confidence >= 0.5,
    ).length;

    if (extraction.trustDelta !== 0) {
      recordEvent(
        sessionKey,
        "trust_delta",
        `${extraction.trustDelta > 0 ? "+" : ""}${extraction.trustDelta} -> ${next.trust}`,
      );
    }

    const advanceResult = advanceIfEligible(next);
    next = advanceResult.session;

    if (advanceResult.advanced) {
      recordEvent(
        sessionKey,
        "chapter_advance",
        `chapter ${next.chapter} / ${CHAPTER_TITLES[next.chapter]}`,
      );
    }

    let ending: EndingResult | null = null;

    if (next.chapter === 5 && !usedStall) {
      const branch = next.endingBranch ?? resolveEnding(next.trust, next.flags.factCount);
      if (!next.flags.endingDelivered) {
        next = {
          ...next,
          endingBranch: branch,
          flags: { ...next.flags, endingDelivered: true },
        };
        recordEvent(
          sessionKey,
          "ending_delivered",
          `${branch} / trust ${next.trust} / facts ${next.flags.factCount}`,
        );
      }
      ending = endingFor(next.endingBranch ?? branch);
    }

    saveSession(next);

    recordEvent(
      sessionKey,
      "simulation_turn",
      `chapter ${next.chapter} / trust ${next.trust} / nodes ${allNodes.length}`,
    );

    try {
      recordLatency({
        sessionKey,
        chapter: next.chapter,
        ttftMs: ttftMs ?? streamDoneAt - streamStartedAt,
        ttsFirstByteMs: 0,
        totalTurnMs: Date.now() - startedAt,
        provider: llmMode(),
        recordedAt: new Date().toISOString(),
      });
    } catch {
      // Metrics are best-effort and must not break the demo line.
    }

    return NextResponse.json(
      {
        reply,
        session: next,
        nodes: listMemoryNodes(sessionKey),
        gates: gatesFor(next),
        ending,
      },
      { headers: NO_STORE },
    );
  } catch (cause) {
    return NextResponse.json(
      {
        error:
          cause instanceof Error ? cause.message : "Simulation turn failed.",
      },
      { status: 500, headers: NO_STORE },
    );
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeSession } from "@/lib/auth-guard";
import { loadConfig, isTwilioConfigured, isLlmConfigured } from "@/lib/config";
import {
  getCallState,
  listEvents,
  listMemoryNodes,
  listRecentTurns,
  seedChapter,
} from "@/lib/db";
import { gatesFor } from "@/lib/state-machine";
import { latencySnapshot } from "@/lib/telemetry";
import { llmMode } from "@/server/llm";
import type {
  ChapterNumber,
  DashboardRuntimeInfo,
  JudgeSeedVariant,
  JudgeSessionPayload,
  SessionRecord,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const bodySchema = z.object({
  sessionKey: z.string().min(1).max(200),
  chapter: z.coerce.number().int().min(1).max(5),
  variant: z.enum(["default", "high_trust", "low_trust"]).default("default"),
});

function runtimeInfo(): DashboardRuntimeInfo {
  const config = loadConfig();
  return {
    llmMode: llmMode(),
    ttsProvider: config.ttsProvider,
    twilioConfigured: isTwilioConfigured(),
    relayConfigured: Boolean(config.relayWsUrl),
    simulated: !isLlmConfigured() || !isTwilioConfigured(),
  };
}

function payloadFor(session: SessionRecord): JudgeSessionPayload {
  return {
    session,
    nodes: listMemoryNodes(session.sessionKey),
    turns: listRecentTurns(session.sessionKey, 40),
    gates: gatesFor(session),
    events: listEvents(session.sessionKey, 30),
    latency: latencySnapshot(),
    judgeMode: true,
    runtime: runtimeInfo(),
    callState: getCallState(session.sessionKey),
  };
}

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
      {
        error:
          "sessionKey, chapter 1..5, and an optional default/high_trust/low_trust variant are required.",
      },
      { status: 400, headers: NO_STORE },
    );
  }

  const config = loadConfig();
  const auth = authorizeSession(
    request,
    parsed.data.sessionKey,
    config.sessionCookieSecret,
    config.judgeAccessKey,
  );
  if (!auth.ok) {
    return NextResponse.json(auth.body, {
      status: auth.status,
      headers: NO_STORE,
    });
  }

  try {
    const chapter = parsed.data.chapter as ChapterNumber;
    const variant = parsed.data.variant as JudgeSeedVariant;
    const session = seedChapter(parsed.data.sessionKey, chapter, variant);
    return NextResponse.json(payloadFor(session), { headers: NO_STORE });
  } catch (cause) {
    return NextResponse.json(
      {
        error:
          cause instanceof Error ? cause.message : "Chapter seed failed.",
      },
      { status: 500, headers: NO_STORE },
    );
  }
}

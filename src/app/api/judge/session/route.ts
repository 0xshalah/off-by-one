import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeSession } from "@/lib/auth-guard";
import { loadConfig, isTwilioConfigured, isLlmConfigured } from "@/lib/config";
import {
  getCallState,
  getOrCreateSession,
  listEvents,
  listMemoryNodes,
  listRecentTurns,
} from "@/lib/db";
import { gatesFor } from "@/lib/state-machine";
import { latencySnapshot } from "@/lib/telemetry";
import { llmMode } from "@/server/llm";
import type {
  DashboardRuntimeInfo,
  JudgeSessionPayload,
  SessionRecord,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const keySchema = z.string().min(1).max(200);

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

export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key") ?? "";
  const parsed = keySchema.safeParse(key);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "A session key is required." },
      { status: 400, headers: NO_STORE },
    );
  }

  const config = loadConfig();
  const auth = authorizeSession(
    request,
    parsed.data,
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
    const session = getOrCreateSession(parsed.data);
    return NextResponse.json(payloadFor(session), { headers: NO_STORE });
  } catch (cause) {
    return NextResponse.json(
      {
        error:
          cause instanceof Error ? cause.message : "Session lookup failed.",
      },
      { status: 500, headers: NO_STORE },
    );
  }
}

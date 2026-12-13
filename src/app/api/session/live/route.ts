/**
 * GET /api/session/live?key=...
 *
 * Read-only snapshot for the call controller. Unlike the judge endpoint this
 * route never creates a session: an unknown key is an honest 404, and the call
 * page keeps its defaults until the first turn or relay setup creates the row.
 */

import { z } from "zod";
import { authorizeSession } from "@/lib/auth-guard";
import { isTwilioConfigured, loadConfig } from "@/lib/config";
import {
  getCallState,
  getSession,
  listEvents,
  listMemoryNodes,
  listRecentTurns,
} from "@/lib/db";
import { llmMode } from "@/server/llm";
import type {
  CallStateRecord,
  DashboardRuntimeInfo,
  JudgeEvent,
  MemoryNode,
  SessionRecord,
  Turn,
} from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;
const keySchema = z.string().min(1).max(200);

interface LiveSessionPayload {
  session: SessionRecord;
  nodes: MemoryNode[];
  turns: Turn[];
  events: JudgeEvent[];
  callState: CallStateRecord | null;
  runtime: Pick<
    DashboardRuntimeInfo,
    "llmMode" | "ttsProvider" | "twilioConfigured"
  >;
}

function runtimeInfo(): LiveSessionPayload["runtime"] {
  const config = loadConfig();
  return {
    llmMode: llmMode(),
    ttsProvider: config.ttsProvider,
    twilioConfigured: isTwilioConfigured(),
  };
}

export async function GET(request: Request): Promise<Response> {
  const rawKey = new URL(request.url).searchParams.get("key") ?? "";
  const parsed = keySchema.safeParse(rawKey.trim());

  if (!parsed.success) {
    return Response.json(
      { error: "A valid session key is required." },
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
    return Response.json(auth.body, {
      status: auth.status,
      headers: NO_STORE,
    });
  }

  const session = getSession(parsed.data);
  if (!session) {
    return Response.json(
      { error: "Session not found." },
      { status: 404, headers: NO_STORE },
    );
  }

  try {
    const payload: LiveSessionPayload = {
      session,
      nodes: listMemoryNodes(session.sessionKey),
      turns: listRecentTurns(session.sessionKey, 24),
      events: listEvents(session.sessionKey, 24),
      callState: getCallState(session.sessionKey),
      runtime: runtimeInfo(),
    };

    return Response.json(payload, { headers: NO_STORE });
  } catch (cause) {
    return Response.json(
      {
        error:
          cause instanceof Error ? cause.message : "Session lookup failed.",
      },
      { status: 500, headers: NO_STORE },
    );
  }
}

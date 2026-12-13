/**
 * GET /api/session/dossier?key=...
 *
 * Read-only judge/developer artifact. The response is a JSON attachment that
 * includes the same ending view the dossier page renders. The advertised case
 * record remains the plain text transcript at /api/session/transcript.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeSession } from "@/lib/auth-guard";
import { loadConfig } from "@/lib/config";
import {
  getCallState,
  getSession,
  listAllTurns,
  listEvents,
  listMemoryNodes,
} from "@/lib/db";
import { buildEndingView } from "@/lib/ending-view";
import { epilogueVoicemail } from "@/server/prompts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const keySchema = z.string().min(1).max(200);

function sanitizeKey(key: string): string {
  const cleaned = key
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return cleaned || "session";
}

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("key") ?? "";
  const parsed = keySchema.safeParse(raw.trim());

  if (!parsed.success) {
    return NextResponse.json(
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
    return NextResponse.json(auth.body, {
      status: auth.status,
      headers: NO_STORE,
    });
  }

  try {
    const session = getSession(parsed.data);
    if (!session) {
      return NextResponse.json(
        { error: "Session not found." },
        { status: 404, headers: NO_STORE },
      );
    }

    const nodes = listMemoryNodes(session.sessionKey);
    const turns = listAllTurns(session.sessionKey);
    const events = listEvents(session.sessionKey, 500);
    const callState = getCallState(session.sessionKey);

    const ending = buildEndingView({
      session,
      nodes,
      turns,
      events,
      callState,
      epilogue: epilogueVoicemail(),
    });

    return NextResponse.json(
      {
        exportedAt: new Date().toISOString(),
        sessionKey: session.sessionKey,
        session,
        nodes,
        turns,
        events,
        callState,
        ending,
      },
      {
        headers: {
          ...NO_STORE,
          "Content-Disposition": `attachment; filename="off-by-one-dossier-${sanitizeKey(
            session.sessionKey,
          )}.json"`,
        },
      },
    );
  } catch (cause) {
    return NextResponse.json(
      {
        error:
          cause instanceof Error ? cause.message : "Dossier export failed.",
      },
      { status: 500, headers: NO_STORE },
    );
  }
}

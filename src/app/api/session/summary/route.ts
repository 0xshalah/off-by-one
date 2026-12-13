/**
 * GET /api/session/summary?key=...
 *
 * Read-only case summary for the ending dossier. It never creates a session:
 * a missing key returns 404 so the page can show the honest empty state.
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

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const keySchema = z.string().min(1).max(200);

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

    return NextResponse.json(
      {
        session,
        nodes: listMemoryNodes(session.sessionKey),
        turns: listAllTurns(session.sessionKey),
        events: listEvents(session.sessionKey, 500),
        callState: getCallState(session.sessionKey),
      },
      { headers: NO_STORE },
    );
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

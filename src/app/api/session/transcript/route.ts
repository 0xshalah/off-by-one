/**
 * GET /api/session/transcript?key=...
 *
 * Full plain text transcript for one session, ordered chronologically. The
 * judge panel and landing shell download this endpoint. No audio is stored or
 * read; only `turns.text` leaves the database.
 */

import { z } from "zod";
import { authorizeSession } from "../../../../lib/auth-guard";
import { loadConfig } from "../../../../lib/config";
import { getSession, listAllTurns } from "../../../../lib/db";
import { CHAPTER_TITLES, type Turn } from "../../../../lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const keySchema = z.string().min(1).max(200);

const NO_STORE_JSON = { "Cache-Control": "no-store" } as const;

function sanitizeKey(key: string): string {
  const cleaned = key
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return cleaned || "session";
}

function turnLine(turn: Turn): string {
  const speaker = turn.role === "caller" ? "Caller" : "Mira";
  return `[${turn.createdAt}] ${speaker}: ${turn.text}`;
}

export async function GET(request: Request): Promise<Response> {
  const key = new URL(request.url).searchParams.get("key") ?? "";
  const parsed = keySchema.safeParse(key.trim());
  if (!parsed.success) {
    return Response.json(
      { error: "A valid session key is required." },
      { status: 400, headers: NO_STORE_JSON },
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
      headers: NO_STORE_JSON,
    });
  }

  const session = getSession(parsed.data);
  if (!session) {
    return Response.json(
      { error: "Session not found." },
      { status: 404, headers: NO_STORE_JSON },
    );
  }

  const turns = listAllTurns(session.sessionKey);
  const ending = session.endingBranch ?? "pending";
  const header = [
    "Off by One - Session Transcript",
    `Session: ${session.sessionKey}`,
    `Chapter: ${session.chapter} - ${CHAPTER_TITLES[session.chapter]}`,
    `Trust: ${session.trust}/100`,
    `Ending: ${ending}`,
    `Exported: ${new Date().toISOString()}`,
    "Disclosure: AI voice experience. Live transcript enabled. No audio is stored.",
    "",
  ];
  const body = [...header, ...turns.map(turnLine)].join("\n");

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="off-by-one-transcript-${sanitizeKey(
        session.sessionKey,
      )}.txt"`,
      "Cache-Control": "no-store",
    },
  });
}

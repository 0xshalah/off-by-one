/**
 * POST /api/session/bootstrap
 *
 * Creates or confirms the browser session cookie. The route is intentionally
 * unauthenticated: it is how a browser gets its first signed cookie. A valid
 * existing cookie always wins so a reload never rotates the session. A client
 * supplied browser key is accepted and signed, which keeps older clients that
 * already store a key in localStorage working. Everything else gets a fresh
 * `client:web_<uuid>` key.
 */

import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { loadConfig } from "@/lib/config";
import {
  SESSION_COOKIE_NAME,
  isBrowserSessionKey,
  readCookie,
  setSessionCookie,
  verifySessionCookie,
} from "@/lib/session-cookie";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const bodySchema = z.object({
  sessionKey: z.string().trim().min(1).max(200).optional(),
});

export async function POST(request: Request): Promise<Response> {
  let body: unknown = {};

  const rawBody = await request.text();
  if (rawBody.trim().length > 0) {
    try {
      body = JSON.parse(rawBody) as unknown;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body." },
        { status: 400, headers: NO_STORE },
      );
    }
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "sessionKey must be a string up to 200 characters." },
      { status: 400, headers: NO_STORE },
    );
  }

  const config = loadConfig();
  const existingKey = verifySessionCookie(
    readCookie(request, SESSION_COOKIE_NAME),
    config.sessionCookieSecret,
  );

  let sessionKey: string;
  if (existingKey) {
    sessionKey = existingKey;
  } else if (
    parsed.data.sessionKey &&
    isBrowserSessionKey(parsed.data.sessionKey)
  ) {
    sessionKey = parsed.data.sessionKey;
  } else {
    sessionKey = `client:web_${randomUUID()}`;
  }

  const response = NextResponse.json({ sessionKey }, { headers: NO_STORE });
  setSessionCookie(response, sessionKey, config.sessionCookieSecret);
  return response;
}

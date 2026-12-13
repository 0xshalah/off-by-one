import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/api-rate-limit";
import { authorizeSession } from "@/lib/auth-guard";
import { loadConfig } from "@/lib/config";
import { getOrCreateSession, resetSession } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const bodySchema = z.object({
  sessionKey: z.string().min(1).max(200),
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
      { error: "sessionKey is required." },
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

  const limited = enforceRateLimit(
    request,
    "/api/session/reset",
    parsed.data.sessionKey,
    10,
    60_000,
  );
  if (limited) return limited;

  try {
    resetSession(parsed.data.sessionKey);
    const session = getOrCreateSession(parsed.data.sessionKey);
    return NextResponse.json(
      { ok: true, session },
      { headers: NO_STORE },
    );
  } catch (cause) {
    return NextResponse.json(
      {
        error:
          cause instanceof Error ? cause.message : "Session reset failed.",
      },
      { status: 500, headers: NO_STORE },
    );
  }
}

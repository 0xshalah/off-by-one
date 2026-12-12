import { NextResponse } from "next/server";
import { z } from "zod";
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

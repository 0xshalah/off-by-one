/**
 * POST /api/judge/lock
 *
 * Clears the judge cookie. The cookie is HttpOnly, so the UI cannot remove it
 * from JavaScript and must call this route.
 */

import { NextResponse } from "next/server";
import { clearJudgeCookie } from "@/lib/session-cookie";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function POST(): Promise<Response> {
  const response = NextResponse.json({ ok: true }, { headers: NO_STORE });
  clearJudgeCookie(response);
  return response;
}

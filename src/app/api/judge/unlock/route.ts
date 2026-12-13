/**
 * POST /api/judge/unlock
 *
 * Exchanges the configured judge access key for a signed `obo_judge` cookie.
 * The key can be supplied as `JUDGE_ACCESS_KEY` (preferred) or the legacy
 * `JUDGE_PIN`. An empty configuration disables unlock with 503.
 */

import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit } from "@/lib/api-rate-limit";
import { loadConfig } from "@/lib/config";
import { setJudgeCookie } from "@/lib/session-cookie";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const bodySchema = z.object({
  key: z.string().optional(),
});

function timingSafeStringEquals(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, "utf8");
  const rightBuffer = Buffer.from(right, "utf8");
  if (leftBuffer.length === 0 || leftBuffer.length !== rightBuffer.length) {
    return false;
  }
  return timingSafeEqual(leftBuffer, rightBuffer);
}

export async function POST(request: Request): Promise<Response> {
  const config = loadConfig();
  if (!config.judgeAccessKey) {
    return NextResponse.json(
      { error: "JUDGE_KEY_NOT_CONFIGURED" },
      { status: 503, headers: NO_STORE },
    );
  }

  const limited = enforceRateLimit(
    request,
    "/api/judge/unlock",
    null,
    5,
    60_000,
  );
  if (limited) return limited;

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
      { error: "INVALID_JUDGE_KEY" },
      { status: 403, headers: NO_STORE },
    );
  }

  const supplied = parsed.data.key ?? "";
  if (!timingSafeStringEquals(supplied, config.judgeAccessKey)) {
    return NextResponse.json(
      { error: "INVALID_JUDGE_KEY" },
      { status: 403, headers: NO_STORE },
    );
  }

  const response = NextResponse.json({ ok: true }, { headers: NO_STORE });
  setJudgeCookie(response, config.sessionCookieSecret);
  return response;
}

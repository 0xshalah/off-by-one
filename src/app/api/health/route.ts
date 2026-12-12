/**
 * GET /api/health
 *
 * Single healthcheck target for Docker, Fly.io and Railway (decision D9).
 * Reports the app, the SQLite check and whether the relay URL is explicitly
 * configured. Never returns paths, connection strings or secrets.
 *
 * 200 when the database answers; 503 when it does not.
 */

import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = {
  "Cache-Control": "no-store, max-age=0",
  "X-Robots-Tag": "noindex",
} as const;

const SERVICE = "off-by-one";

export async function GET(): Promise<Response> {
  let db: "ok" | "error" = "ok";

  try {
    getDb().prepare("SELECT 1").get();
  } catch {
    db = "error";
  }

  // The config module returns a localhost default when RELAY_WS_URL is absent,
  // so checking the raw variable distinguishes "deploy set this" from "we are
  // falling back to the local default". No value is echoed back.
  const relayUrl = process.env.RELAY_WS_URL;
  const relay: "configured" | "unchecked" =
    typeof relayUrl === "string" && relayUrl.trim().length > 0
      ? "configured"
      : "unchecked";

  return NextResponse.json(
    {
      ok: db === "ok",
      service: SERVICE,
      db,
      relay,
      uptimeSeconds: Math.round(process.uptime()),
    },
    {
      status: db === "ok" ? 200 : 503,
      headers: NO_STORE,
    },
  );
}

/**
 * Persistent outbound call rate limits.
 *
 * Every check reads and writes the `outbound_calls` table inside a single
 * transaction so two concurrent callbacks cannot both pass the same window.
 * Timestamps are ISO strings, which sort lexicographically, so date math is
 * done in JavaScript and compared as text in SQLite.
 */

import type BetterSqlite3 from "better-sqlite3";

export interface OutboundRequest {
  sessionKey: string;
  identity: string;
  kind: "browser" | "pstn";
  target?: string;
  judgeMode: boolean;
  now?: Date;
}

export type RateLimitReason = "session" | "target" | "daily";

export interface RateLimitDecision {
  allowed: boolean;
  id?: number;
  reason?: RateLimitReason;
  retryAfterSeconds?: number;
}

const SESSION_WINDOW_JUDGE_MS = 60_000;
const SESSION_WINDOW_PUBLIC_MS = 3_600_000;
const TARGET_WINDOW_MS = 3_600_000;
const DAILY_WINDOW_MS = 86_400_000;
const DAILY_CAP = 20;

interface LastCallRow {
  last: string | null;
}

interface CountRow {
  count: number;
}

function isoAt(now: Date, offsetMs: number): string {
  return new Date(now.getTime() - offsetMs).toISOString();
}

function retryAfterMs(now: Date, sinceIso: string | null, windowMs: number): number {
  if (!sinceIso) return 1;
  const since = new Date(sinceIso).getTime();
  if (!Number.isFinite(since)) return Math.ceil(windowMs / 1_000);
  return Math.max(1, Math.ceil((since + windowMs - now.getTime()) / 1_000));
}

export function countOutboundSince(db: BetterSqlite3.Database, sinceIso: string): number {
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM outbound_calls WHERE created_at > ?")
    .get(sinceIso) as CountRow | undefined;
  return row ? row.count : 0;
}

export function lastOutboundForSession(
  db: BetterSqlite3.Database,
  sessionKey: string,
): string | null {
  const row = db
    .prepare(
      "SELECT MAX(created_at) AS last FROM outbound_calls WHERE session_key = ?",
    )
    .get(sessionKey) as LastCallRow | undefined;
  return row?.last ?? null;
}

export function lastOutboundForTarget(
  db: BetterSqlite3.Database,
  target: string,
): string | null {
  const row = db
    .prepare("SELECT MAX(created_at) AS last FROM outbound_calls WHERE target = ?")
    .get(target) as LastCallRow | undefined;
  return row?.last ?? null;
}

/**
 * Checks the limits and inserts a reservation row when allowed. The caller
 * owns the returned id and must `releaseOutboundCall` it if the provider
 * rejects the call.
 */
export function reserveOutboundCall(
  db: BetterSqlite3.Database,
  request: OutboundRequest,
): RateLimitDecision {
  const now = request.now ?? new Date();
  const nowIso = now.toISOString();
  const sessionWindowMs = request.judgeMode
    ? SESSION_WINDOW_JUDGE_MS
    : SESSION_WINDOW_PUBLIC_MS;

  const reserve = db.transaction((): RateLimitDecision => {
    const lastSession = lastOutboundForSession(db, request.sessionKey);
    if (lastSession && now.getTime() - new Date(lastSession).getTime() < sessionWindowMs) {
      return {
        allowed: false,
        reason: "session",
        retryAfterSeconds: retryAfterMs(now, lastSession, sessionWindowMs),
      };
    }

    if (request.kind === "pstn" && request.target) {
      const lastTarget = lastOutboundForTarget(db, request.target);
      if (lastTarget && now.getTime() - new Date(lastTarget).getTime() < TARGET_WINDOW_MS) {
        return {
          allowed: false,
          reason: "target",
          retryAfterSeconds: retryAfterMs(now, lastTarget, TARGET_WINDOW_MS),
        };
      }
    }

    const dailySince = isoAt(now, DAILY_WINDOW_MS);
    if (countOutboundSince(db, dailySince) >= DAILY_CAP) {
      const oldest = db
        .prepare(
          "SELECT created_at FROM outbound_calls WHERE created_at > ? ORDER BY created_at ASC LIMIT 1",
        )
        .get(dailySince) as { created_at: string } | undefined;
      return {
        allowed: false,
        reason: "daily",
        retryAfterSeconds: oldest
          ? retryAfterMs(now, oldest.created_at, DAILY_WINDOW_MS)
          : Math.ceil(DAILY_WINDOW_MS / 1_000),
      };
    }

    const result = db
      .prepare(
        `INSERT INTO outbound_calls
           (session_key, identity, kind, target, provider_sid, created_at)
         VALUES (?, ?, ?, ?, NULL, ?)`,
      )
      .run(
        request.sessionKey,
        request.identity,
        request.kind,
        request.kind === "pstn" ? (request.target ?? null) : null,
        nowIso,
      );

    return { allowed: true, id: Number(result.lastInsertRowid) };
  });

  return reserve();
}

export function releaseOutboundCall(db: BetterSqlite3.Database, id: number): void {
  db.prepare("DELETE FROM outbound_calls WHERE id = ?").run(id);
}

export function attachProviderSid(
  db: BetterSqlite3.Database,
  id: number,
  sid: string,
): void {
  db.prepare("UPDATE outbound_calls SET provider_sid = ? WHERE id = ?").run(sid, id);
}

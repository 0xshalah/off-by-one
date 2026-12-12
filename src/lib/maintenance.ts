/**
 * Retention, size reporting and database hygiene for Off by One.
 *
 * Every function takes an open `better-sqlite3` handle as its first argument so
 * tests can use an in-memory database and scripts can decide the path. This
 * module never reads `process.env`; configuration lives in `config.ts`.
 *
 * PRD section 5 (storage) and section 10 (privacy) say text transcripts expire
 * after 30 days and no audio is ever stored. This file owns the text side of
 * that promise. See `docs/MAINTENANCE.md` for the operator procedure.
 */

import type BetterSqlite3 from "better-sqlite3";

export interface PurgeResult {
  turns: number;
  events: number;
  memoryNodes: number;
  cutoffIso: string;
}

export interface PurgeOptions {
  /** Retention window in days. Defaults to 30 (PRD section 10). */
  days?: number;
  /** Clock override for tests. Defaults to the current instant. */
  now?: Date;
  /**
   * Keep memory nodes regardless of age. Defaults to true.
   *
   * The PRD only names `turns` for the 30-day TTL. The memory graph is what
   * makes calls 2 through 5 feel continuous, so the default preserves nodes for
   * the whole five-call relationship. Set this to false to opt into node expiry
   * for a stricter data-minimization posture.
   */
  keepMemoryNodes?: boolean;
}

export interface DatabaseStats {
  sessions: number;
  turns: number;
  nodes: number;
  events: number;
  outboundCalls: number;
  /** Logical SQLite size in bytes, or null for an in-memory database. */
  bytes: number | null;
}

export interface IntegrityResult {
  ok: boolean;
  result: string;
}

const DEFAULT_RETENTION_DAYS = 30;
const MS_PER_DAY = 86_400_000;

interface StatsRow {
  sessions: number;
  turns: number;
  nodes: number;
  events: number;
  outbound_calls: number;
}

interface IntegrityRow {
  integrity_check: string;
}

function normalizedDays(days: number | undefined): number {
  if (typeof days !== "number" || !Number.isFinite(days) || days <= 0) {
    return DEFAULT_RETENTION_DAYS;
  }
  return days;
}

/**
 * Timestamp of the retention boundary. Rows created strictly before this ISO
 * string are expired. Exported so the CLI dry run counts the same rows that
 * `purgeExpiredData` would delete.
 */
export function retentionCutoffIso(now: Date, days = DEFAULT_RETENTION_DAYS): string {
  return new Date(now.getTime() - normalizedDays(days) * MS_PER_DAY).toISOString();
}

/**
 * Deletes expired transcript and event rows.
 *
 * `turns` and `judge_events` are always purged. `memory_nodes` are purged only
 * when `keepMemoryNodes` is false; the default keeps the cross-call graph that
 * the five-call arc depends on. Deletes run inside one transaction so a reader
 * never observes a half-purged session.
 */
export function purgeExpiredData(
  db: BetterSqlite3.Database,
  options: PurgeOptions = {},
): PurgeResult {
  const days = normalizedDays(options.days);
  const now = options.now ?? new Date();
  const keepMemoryNodes = options.keepMemoryNodes ?? true;
  const cutoffIso = retentionCutoffIso(now, days);

  const purge = db.transaction((): PurgeResult => {
    const turns = db
      .prepare("DELETE FROM turns WHERE created_at < ?")
      .run(cutoffIso).changes;
    const events = db
      .prepare("DELETE FROM judge_events WHERE created_at < ?")
      .run(cutoffIso).changes;
    const memoryNodes = keepMemoryNodes
      ? 0
      : db.prepare("DELETE FROM memory_nodes WHERE created_at < ?").run(cutoffIso)
          .changes;

    return { turns, events, memoryNodes, cutoffIso };
  });

  return purge();
}

function isMemoryDatabase(db: BetterSqlite3.Database): boolean {
  return db.name === ":memory:" || db.name === "";
}

/**
 * Row counts for the dashboard and the health endpoint. `bytes` is the logical
 * SQLite size (page count times page size), which includes committed WAL frames
 * and stays meaningful while the file is open.
 */
export function databaseStats(db: BetterSqlite3.Database): DatabaseStats {
  const row = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM sessions) AS sessions,
         (SELECT COUNT(*) FROM turns) AS turns,
         (SELECT COUNT(*) FROM memory_nodes) AS nodes,
         (SELECT COUNT(*) FROM judge_events) AS events,
         (SELECT COUNT(*) FROM outbound_calls) AS outbound_calls`,
    )
    .get() as StatsRow | undefined;

  const pageCount = db.pragma("page_count", { simple: true }) as number;
  const pageSize = db.pragma("page_size", { simple: true }) as number;
  const bytes = isMemoryDatabase(db)
    ? null
    : Number.isFinite(pageCount) && Number.isFinite(pageSize)
      ? pageCount * pageSize
      : null;

  return {
    sessions: row?.sessions ?? 0,
    turns: row?.turns ?? 0,
    nodes: row?.nodes ?? 0,
    events: row?.events ?? 0,
    outboundCalls: row?.outbound_calls ?? 0,
    bytes,
  };
}

/**
 * Runs `PRAGMA integrity_check`. A healthy database returns a single `ok` row.
 * Any other text is reported verbatim so an operator can paste it into the
 * incident log.
 */
export function integrityCheck(db: BetterSqlite3.Database): IntegrityResult {
  const rows = db.prepare("PRAGMA integrity_check").all() as IntegrityRow[];
  const messages = rows
    .map((row) => row.integrity_check)
    .filter((value): value is string => typeof value === "string");

  const result = messages.length > 0 ? messages.join("; ") : "no result";
  return { ok: result === "ok", result };
}

/**
 * Truncates the write-ahead log so the `-wal` file does not grow without bound.
 * Safe to call on a live connection; it is a no-op for an in-memory database.
 */
export function checkpoint(db: BetterSqlite3.Database): void {
  db.pragma("wal_checkpoint(TRUNCATE)");
}

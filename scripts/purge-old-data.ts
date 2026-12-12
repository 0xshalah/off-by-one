/**
 * Purge expired transcript data from the Off by One SQLite database.
 *
 * Usage:
 *   npx tsx scripts/purge-old-data.ts
 *   npx tsx scripts/purge-old-data.ts --db /data/off-by-one.db --days 30
 *   npx tsx scripts/purge-old-data.ts --include-memory-nodes
 *   npx tsx scripts/purge-old-data.ts --dry-run
 *
 * Writes one JSON summary to stdout so cron and Fly scheduled machines can
 * capture the result. Refuses to run against an in-memory database.
 *
 * Exit codes: 0 on success (including a dry run), 1 on bad arguments or a
 * database error.
 */

import { resolve } from "node:path";
import type BetterSqlite3 from "better-sqlite3";
import { loadConfig } from "../src/lib/config";
import { openDatabase } from "../src/lib/db";
import {
  checkpoint,
  databaseStats,
  purgeExpiredData,
  retentionCutoffIso,
} from "../src/lib/maintenance";

interface Options {
  dbPath: string | null;
  days: number;
  includeMemoryNodes: boolean;
  dryRun: boolean;
  help: boolean;
}

const DEFAULT_DAYS = 30;

function usage(): string {
  return [
    "Usage: tsx scripts/purge-old-data.ts [options]",
    "",
    "  --db <path>             Database file. Defaults to DATABASE_PATH from config.",
    "  --days <n>              Retention window in days. Default 30.",
    "  --include-memory-nodes  Also expire memory_nodes (off by default).",
    "  --dry-run               Count expired rows without deleting anything.",
    "  --help                  Print this message.",
  ].join("\n");
}

function fail(message: string): never {
  throw new Error(message);
}

function parseArgs(argv: string[]): Options {
  const options: Options = {
    dbPath: null,
    days: DEFAULT_DAYS,
    includeMemoryNodes: false,
    dryRun: false,
    help: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--db") {
      const value = argv[index + 1];
      if (!value) fail("--db needs a path");
      options.dbPath = value;
      index += 1;
    } else if (arg.startsWith("--db=")) {
      options.dbPath = arg.slice("--db=".length);
    } else if (arg === "--days") {
      const value = argv[index + 1];
      if (!value) fail("--days needs a number");
      options.days = Number.parseInt(value, 10);
      index += 1;
    } else if (arg.startsWith("--days=")) {
      options.days = Number.parseInt(arg.slice("--days=".length), 10);
    } else if (arg === "--include-memory-nodes") {
      options.includeMemoryNodes = true;
    } else if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else {
      fail(`unknown argument ${arg}\n\n${usage()}`);
    }
  }

  if (!Number.isFinite(options.days) || options.days <= 0) {
    fail("--days must be a positive integer");
  }

  return options;
}

/** Counts the rows a purge would delete. Table names are a closed set. */
function countExpired(
  db: BetterSqlite3.Database,
  table: "turns" | "judge_events" | "memory_nodes",
  cutoffIso: string,
): number {
  const row = db
    .prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE created_at < ?`)
    .get(cutoffIso) as { count: number } | undefined;
  return row ? row.count : 0;
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));

  if (options.help) {
    console.log(usage());
    return;
  }

  const rawPath = options.dbPath ?? loadConfig().databasePath;

  if (rawPath === ":memory:") {
    fail("refusing to run against an in-memory database");
  }

  const dbPath = resolve(rawPath);
  const db = openDatabase(dbPath);

  try {
    const now = new Date();
    const cutoffIso = retentionCutoffIso(now, options.days);
    const keepMemoryNodes = !options.includeMemoryNodes;

    if (options.dryRun) {
      const summary = {
        mode: "dry-run" as const,
        database: dbPath,
        days: options.days,
        keepMemoryNodes,
        cutoffIso,
        wouldDelete: {
          turns: countExpired(db, "turns", cutoffIso),
          events: countExpired(db, "judge_events", cutoffIso),
          memoryNodes: keepMemoryNodes
            ? 0
            : countExpired(db, "memory_nodes", cutoffIso),
        },
        stats: databaseStats(db),
      };
      console.log(JSON.stringify(summary, null, 2));
      return;
    }

    const result = purgeExpiredData(db, {
      days: options.days,
      now,
      keepMemoryNodes,
    });
    checkpoint(db);

    const summary = {
      mode: "purge" as const,
      database: dbPath,
      days: options.days,
      keepMemoryNodes,
      cutoffIso: result.cutoffIso,
      deleted: {
        turns: result.turns,
        events: result.events,
        memoryNodes: result.memoryNodes,
      },
      stats: databaseStats(db),
    };
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    db.close();
  }
}

try {
  main();
  process.exitCode = 0;
} catch (error) {
  const detail = error instanceof Error ? error.message : String(error);
  console.error(`purge-old-data: ${detail}`);
  process.exitCode = 1;
}

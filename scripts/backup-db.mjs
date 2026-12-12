#!/usr/bin/env node
/**
 * Off by One SQLite backup with verification and retention.
 *
 * Usage:
 *   node scripts/backup-db.mjs
 *   node scripts/backup-db.mjs --source /data/off-by-one.db --dest-dir /data/backups
 *   node scripts/backup-db.mjs --keep 14
 *
 * Defaults:
 *   source    ./data/off-by-one.db
 *   dest-dir  ./data/backups
 *   keep      7 backups in total, including the new one
 *
 * Uses the better-sqlite3 backup API (a consistent snapshot of a live WAL
 * database) and falls back to VACUUM INTO if the API is unavailable or fails.
 * The new file is opened read-only and checked with PRAGMA integrity_check.
 *
 * Guarantees:
 *   - never overwrites an existing file, even within the same millisecond
 *   - moves a backup that fails the integrity check aside as .corrupt, so
 *     retention ignores it and nobody restores it by accident
 *   - exit 0 on a verified backup, 1 on any failure
 */

import { existsSync, mkdirSync, readdirSync, renameSync, statSync, unlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import Database from "better-sqlite3";

const DEFAULT_SOURCE = "./data/off-by-one.db";
const DEFAULT_DEST_DIR = "./data/backups";
const DEFAULT_KEEP = 7;
const BACKUP_PATTERN = /^off-by-one-.+\.db$/;

function usage() {
  return [
    "Usage: node scripts/backup-db.mjs [options]",
    "",
    "  --source <path>    Source database. Default ./data/off-by-one.db",
    "  --dest-dir <path>  Backup directory. Default ./data/backups",
    "  --keep <n>         How many backup files to keep. Default 7",
    "  --help             Print this message.",
  ].join("\n");
}

function parseArgs(argv) {
  const options = {
    source: DEFAULT_SOURCE,
    destDir: DEFAULT_DEST_DIR,
    keep: DEFAULT_KEEP,
    help: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--source") {
      options.source = argv[index + 1];
      if (!options.source) throw new Error("--source needs a path");
      index += 1;
    } else if (arg.startsWith("--source=")) {
      options.source = arg.slice("--source=".length);
    } else if (arg === "--dest-dir") {
      options.destDir = argv[index + 1];
      if (!options.destDir) throw new Error("--dest-dir needs a path");
      index += 1;
    } else if (arg.startsWith("--dest-dir=")) {
      options.destDir = arg.slice("--dest-dir=".length);
    } else if (arg === "--keep") {
      options.keep = Number.parseInt(argv[index + 1], 10);
      if (!Number.isFinite(options.keep)) throw new Error("--keep needs a number");
      index += 1;
    } else if (arg.startsWith("--keep=")) {
      options.keep = Number.parseInt(arg.slice("--keep=".length), 10);
    } else if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else {
      throw new Error(`unknown argument ${arg}\n\n${usage()}`);
    }
  }

  if (!Number.isFinite(options.keep) || options.keep < 1) {
    throw new Error("--keep must be 1 or greater");
  }

  return options;
}

function timestampForFilename(date) {
  // ISO with colons and dots replaced so Windows and S3 both accept the name.
  return date.toISOString().replace(/[:.]/g, "-");
}

function uniqueDestination(destDir, stamp) {
  const base = `off-by-one-${stamp}`;
  for (let attempt = 1; attempt <= 100; attempt += 1) {
    const name = attempt === 1 ? `${base}.db` : `${base}-${attempt}.db`;
    const candidate = join(destDir, name);
    if (!existsSync(candidate)) return candidate;
  }
  throw new Error(`could not find a free backup name for ${base}`);
}

/** Never overwrite an existing .corrupt file either. */
function corruptPathFor(destination) {
  const base = `${destination}.corrupt`;
  if (!existsSync(base)) return base;
  for (let attempt = 1; attempt <= 100; attempt += 1) {
    const candidate = `${base}-${attempt}`;
    if (!existsSync(candidate)) return candidate;
  }
  throw new Error(`could not find a free .corrupt name for ${destination}`);
}

function checkIntegrity(filePath) {
  let result;
  try {
    const checkDb = new Database(filePath, { readonly: true, fileMustExist: true });
    try {
      const rows = checkDb.prepare("PRAGMA integrity_check").all();
      const messages = rows
        .map((row) => String(Object.values(row)[0]))
        .filter((value) => value.length > 0);
      result = messages.length > 0 ? messages.join("; ") : "no result";
    } finally {
      checkDb.close();
    }
  } finally {
    // Opening a WAL-mode snapshot read-only can create empty -wal/-shm files.
    // The main file is complete after a clean close, so remove the sidecars.
    removeSidecars(filePath);
  }
  return result;
}

function removeSidecars(dbPath) {
  for (const suffix of ["-wal", "-shm"]) {
    const sidecar = `${dbPath}${suffix}`;
    if (existsSync(sidecar)) unlinkSync(sidecar);
  }
}

/** Removes -wal/-shm files whose .db is already pruned. */
function cleanupOrphanSidecars(destDir) {
  let removed = 0;
  for (const name of readdirSync(destDir)) {
    if (!name.startsWith("off-by-one-")) continue;
    for (const suffix of ["-wal", "-shm"]) {
      if (!name.endsWith(`.db${suffix}`)) continue;
      const dbName = name.slice(0, -suffix.length);
      if (!existsSync(join(destDir, dbName))) {
        unlinkSync(join(destDir, name));
        removed += 1;
      }
    }
  }
  return removed;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} bytes`;
  const kib = bytes / 1024;
  if (kib < 1024) return `${bytes} bytes (${kib.toFixed(1)} KB)`;
  return `${bytes} bytes (${(kib / 1024).toFixed(2)} MB)`;
}

/** Newest first by modification time, restricted to our own file names. */
function listBackups(destDir, excludePath) {
  if (!existsSync(destDir)) return [];

  const entries = readdirSync(destDir)
    .filter((name) => BACKUP_PATTERN.test(name))
    .map((name) => {
      const fullPath = join(destDir, name);
      return { path: fullPath, mtimeMs: statSync(fullPath).mtimeMs };
    })
    .filter((entry) => entry.path !== excludePath)
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  return entries;
}

function pruneBackups(destDir, keep, currentPath) {
  const backups = listBackups(destDir, currentPath);
  const allowedOlder = Math.max(0, keep - 1);
  if (backups.length <= allowedOlder) return [];

  const removed = [];
  for (const entry of backups.slice(allowedOlder)) {
    unlinkSync(entry.path);
    removeSidecars(entry.path);
    removed.push(entry.path);
  }
  return removed;
}

async function createBackup(db, destPath) {
  if (typeof db.backup === "function") {
    try {
      await db.backup(destPath);
      return "backup API";
    } catch (error) {
      // Remove a partial file so VACUUM INTO can create a fresh one.
      if (existsSync(destPath)) unlinkSync(destPath);
      console.error(
        `backup-db: backup API failed (${error instanceof Error ? error.message : String(error)}), trying VACUUM INTO`,
      );
    }
  }

  db.prepare("VACUUM INTO ?").run(destPath);
  return "VACUUM INTO";
}

async function main() {
  const options = parseArgs(process.argv.slice(2));

  if (options.help) {
    console.log(usage());
    return;
  }

  if (options.source === ":memory:") {
    throw new Error("refusing to back up an in-memory database");
  }

  const sourcePath = resolve(options.source);
  const destDir = resolve(options.destDir);

  if (!existsSync(sourcePath)) {
    throw new Error(`source database not found: ${sourcePath}`);
  }

  mkdirSync(destDir, { recursive: true });

  const destination = uniqueDestination(destDir, timestampForFilename(new Date()));

  const db = new Database(sourcePath);
  let method;
  try {
    method = await createBackup(db, destination);
  } catch (error) {
    // A failed API fallback can leave a partial file. Never leave it behind.
    if (existsSync(destination)) unlinkSync(destination);
    throw error;
  } finally {
    db.close();
  }

  const size = statSync(destination).size;

  let integrity;
  try {
    integrity = checkIntegrity(destination);
  } catch (error) {
    const corruptPath = corruptPathFor(destination);
    renameSync(destination, corruptPath);
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`backup could not be verified (${detail}); moved aside to ${corruptPath}`);
  }

  console.log(`source: ${sourcePath}`);
  console.log(`destination: ${destination}`);
  console.log(`method: ${method}`);
  console.log(`size: ${formatBytes(size)}`);
  console.log(`integrity: ${integrity}`);

  if (integrity !== "ok") {
    const corruptPath = corruptPathFor(destination);
    renameSync(destination, corruptPath);
    throw new Error(
      `backup failed integrity_check; moved aside to ${corruptPath}`,
    );
  }

  const removed = pruneBackups(destDir, options.keep, destination);
  const orphaned = cleanupOrphanSidecars(destDir);
  console.log(
    removed.length > 0
      ? `pruned: ${removed.join(", ")}`
      : `pruned: none (keeping ${options.keep} in total)`,
  );
  if (orphaned > 0) {
    console.log(`cleaned sidecars: ${orphaned}`);
  }
}

try {
  await main();
  process.exitCode = 0;
} catch (error) {
  const detail = error instanceof Error ? error.message : String(error);
  console.error(`backup-db: ${detail}`);
  process.exitCode = 1;
}

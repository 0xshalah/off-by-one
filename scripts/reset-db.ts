/**
 * Delete the local SQLite database and recreate the schema.
 *
 * Usage: npm run db:reset
 */

import { existsSync, rmSync } from "node:fs";
import { loadConfig } from "../src/lib/config";
import { getDb } from "../src/lib/db";

const config = loadConfig();
const databasePath = config.databasePath;

if (databasePath === ":memory:") {
  getDb();
  console.log("Reopened in-memory database with a fresh schema.");
} else {
  for (const suffix of ["", "-wal", "-shm"]) {
    const filePath = `${databasePath}${suffix}`;
    if (existsSync(filePath)) {
      rmSync(filePath, { force: true });
    }
  }
  getDb();
  console.log(`Reset database at ${databasePath}`);
}

console.log("Off by One is ready for a new call.");

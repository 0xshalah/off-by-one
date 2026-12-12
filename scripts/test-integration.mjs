#!/usr/bin/env node
/**
 * Convenience wrapper for the integration suite.
 *
 * Runs `vitest run tests/integration` in the project root and prints a clear
 * pass/fail summary. This does not replace `npm test`; it is only a shortcut
 * for iterating on the route and relay integration tests.
 */

import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const vitestCli = resolve(root, "node_modules/vitest/vitest.mjs");
const startedAt = Date.now();

const result = spawnSync(process.execPath, [vitestCli, "run", "tests/integration"], {
  cwd: root,
  stdio: "inherit",
});

const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
const passed = result.status === 0;

console.log("");
console.log("----------------------------------------");
console.log(
  passed
    ? `PASS: integration suite green in ${seconds}s`
    : `FAIL: integration suite failed (exit ${result.status ?? "unknown"}) after ${seconds}s`,
);
console.log("----------------------------------------");

if (result.error) {
  console.error(result.error.message);
}

process.exit(passed ? 0 : 1);

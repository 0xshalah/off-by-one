#!/usr/bin/env node
/**
 * Off by One design-token audit.
 *
 * Dependency free. Scans src/components/**\/*.tsx and src/app/**\/*.tsx for raw
 * hex colors and compares them with the token set declared in
 * tailwind.config.ts plus src/app/globals.css.
 *
 * Exit codes:
 *   0  no off-token hex colors (or --allow was passed)
 *   1  at least one off-token hex color
 *
 * Usage:
 *   node scripts/check-tokens.mjs
 *   node scripts/check-tokens.mjs --allow
 *   node scripts/check-tokens.mjs --json
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = process.cwd();
const JSON_MODE = process.argv.includes("--json");
const ALLOW = process.argv.includes("--allow");

const SCAN_DIRS = [join(ROOT, "src", "components"), join(ROOT, "src", "app")];
const TOKEN_SOURCES = [
  join(ROOT, "tailwind.config.ts"),
  join(ROOT, "src", "app", "globals.css"),
];

function normalizeHex(value) {
  let hex = String(value).trim().replace(/^#/, "").toUpperCase();
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((char) => char + char)
      .join("");
  }
  return `#${hex}`;
}

function walk(dir, output = []) {
  if (!existsSync(dir)) {
    return output;
  }
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, output);
    } else if (entry.name.endsWith(".tsx")) {
      output.push(full);
    }
  }
  return output;
}

function rel(file) {
  return relative(ROOT, file).split(sep).join("/");
}

/* ---------- token set ---------- */

const tokens = new Set();
const tokenNames = new Map();
const tokenSourceLabels = [];

for (const source of TOKEN_SOURCES) {
  if (!existsSync(source)) {
    continue;
  }
  tokenSourceLabels.push(rel(source));
  const content = readFileSync(source, "utf8");
  const isCss = source.endsWith(".css");
  // Read named declarations, not every stray hex in the file. A value only
  // becomes a token when it is attached to a documented name.
  const pattern = isCss
    ? /--obo-([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\b/g
    : /["']([a-z0-9-]+)["']\s*:\s*["'](#[0-9a-fA-F]{3,8})["']/g;
  for (const match of content.matchAll(pattern)) {
    const name = isCss ? `--obo-${match[1]}` : `obo.${match[1]}`;
    const hex = normalizeHex(match[2]);
    tokens.add(hex);
    if (!tokenNames.has(hex)) {
      tokenNames.set(hex, []);
    }
    const names = tokenNames.get(hex);
    if (!names.includes(name)) {
      names.push(name);
    }
  }
}

/* ---------- scan ---------- */

const files = SCAN_DIRS.flatMap((dir) => walk(dir)).sort();
const occurrences = [];
const byValue = new Map();

for (const file of files) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const match of line.matchAll(
      /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g,
    )) {
      const hex = normalizeHex(match[0]);
      const entry = {
        file: rel(file),
        line: index + 1,
        hex,
        token: tokens.has(hex),
      };
      occurrences.push(entry);

      if (!byValue.has(hex)) {
        byValue.set(hex, { hex, count: 0, examples: [], token: entry.token });
      }
      const bucket = byValue.get(hex);
      bucket.count += 1;
      if (bucket.examples.length < 3) {
        const example = `${entry.file}:${entry.line}`;
        if (!bucket.examples.includes(example)) {
          bucket.examples.push(example);
        }
      }
    }
  });
}

const distinct = [...byValue.values()].sort((a, b) => {
  if (b.count !== a.count) {
    return b.count - a.count;
  }
  return a.hex.localeCompare(b.hex);
});

const offToken = distinct.filter((entry) => !entry.token);
const inToken = distinct.filter((entry) => entry.token);
const offTokenOccurrences = offToken.reduce((sum, entry) => sum + entry.count, 0);

/* ---------- output ---------- */

function pad(value, width) {
  const text = String(value);
  return text.length >= width ? text : text + " ".repeat(width - text.length);
}

function printTable(rows) {
  console.log(`${pad("HEX", 10)}${pad("COUNT", 7)}EXAMPLES`);
  console.log("-".repeat(84));
  for (const row of rows) {
    console.log(
      `${pad(row.hex, 10)}${pad(row.count, 7)}${row.examples.join(", ")}`,
    );
  }
}

const result = {
  tool: "check-tokens",
  tokenSources: tokenSourceLabels,
  tokenCount: tokens.size,
  tokens: [...tokens].sort(),
  namedTokens: [...tokenNames.entries()]
    .map(([hex, names]) => ({ hex, names }))
    .sort((a, b) => a.hex.localeCompare(b.hex)),
  filesScanned: files.length,
  totalHexOccurrences: occurrences.length,
  distinctHexValues: distinct.length,
  inTokenValues: inToken.length,
  offTokenValues: offToken.length,
  offTokenOccurrences,
  offToken: offToken.map((entry) => ({
    hex: entry.hex,
    count: entry.count,
    examples: entry.examples,
  })),
  allow: ALLOW,
  pass: offToken.length === 0,
};

if (JSON_MODE) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.pass || ALLOW ? 0 : 1);
}

console.log("Off by One design-token audit");
console.log(`Token sources: ${tokenSourceLabels.join(", ")}`);
console.log(`Defined tokens: ${tokens.size}`);
console.log(
  `Scanned ${files.length} files, ${occurrences.length} hex occurrences, ${distinct.length} distinct values.`,
);
console.log("");

if (offToken.length === 0) {
  console.log("PASS: every raw hex color is a declared token.");
  process.exit(0);
}

console.log(
  `Off-token colors: ${offToken.length} distinct values, ${offTokenOccurrences} occurrences.`,
);
printTable(offToken);
console.log("");

console.log("On-token usage (top 10):");
printTable(inToken.slice(0, 10));
console.log("");

if (ALLOW) {
  console.log(
    `ALLOWED: ${offToken.length} off-token color(s) present, --allow set so exit code is 0.`,
  );
  process.exit(0);
}

console.log(
  `FAILED: ${offToken.length} off-token color(s). Add them to tailwind.config.ts or replace them with an existing token.`,
);
process.exit(1);

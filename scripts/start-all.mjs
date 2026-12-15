#!/usr/bin/env node
/**
 * Production supervisor for the single Off by One container (decision D9).
 *
 * Starts three processes and keeps them together:
 *   - Next.js on APP_PORT (default 3000, internal, not published)
 *   - the Conversation Relay on RELAY_PORT (default 8081, internal, not published)
 *   - Caddy on PUBLIC_PORT, else the platform PORT, else 8080 (only public listener)
 *
 * Port contract shared by Railway, Northflank, Fly and Render:
 *   PUBLIC_PORT  public listener for Caddy. An explicit PUBLIC_PORT (Fly,
 *                Northflank) wins; otherwise we use the platform-injected PORT
 *                (Railway, Render); with neither set we fall back to 8080.
 *                Either way the platform's public PORT ends up on Caddy only.
 *   APP_PORT     internal Next.js port. Never the platform PORT.
 *   RELAY_PORT   internal relay port.
 * Next is spawned with -p APP_PORT *and* PORT=APP_PORT, so it can never race
 * Caddy for the platform's public port.
 *
 * Local checks can skip a process:
 *   SKIP_CADDY=1 node scripts/start-all.mjs   (Next + relay only)
 *   SKIP_RELAY=1 node scripts/start-all.mjs   (Next + Caddy only)
 *
 * Any child that exits tears the group down. A non-zero exit is reported as
 * exit 1 so Fly, Railway, Northflank, Render and Docker restart the machine.
 */

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));

// Public port: an explicit PUBLIC_PORT (Fly, Northflank) wins; otherwise the
// platform-injected PORT (Railway, Render) is the public port; bare containers
// default to 8080.
const PUBLIC_PORT = process.env.PUBLIC_PORT || process.env.PORT || "8080";
const APP_PORT = process.env.APP_PORT || "3000";
const RELAY_PORT = process.env.RELAY_PORT || "8081";

const CADDY_BIN = process.env.CADDY_BIN || "caddy";
const SHUTDOWN_TIMEOUT_MS = 8000;

/** @type {Array<{ name: string, child: import("node:child_process").ChildProcess }>} */
const children = [];
let shuttingDown = false;
let finalCode = 0;

function log(message) {
  process.stdout.write(`[start-all] ${message}\n`);
}

/**
 * Prefix each line so interleaved Next, relay and Caddy logs stay readable.
 */
function pipeLines(name, stream) {
  if (!stream) return;
  let buffer = "";
  stream.setEncoding("utf8");
  stream.on("data", (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (line.length > 0) process.stdout.write(`[${name}] ${line}\n`);
    }
  });
  stream.on("end", () => {
    if (buffer.length > 0) process.stdout.write(`[${name}] ${buffer}\n`);
    buffer = "";
  });
}

function isRunning(child) {
  return child.exitCode === null && child.signalCode === null;
}

function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  finalCode = code;
  log(`shutting down with exit code ${code}`);

  for (const { name, child } of children) {
    if (!isRunning(child)) continue;
    log(`sending SIGTERM to ${name}`);
    try {
      child.kill("SIGTERM");
    } catch {
      // already gone
    }
  }

  // Escalate if a process ignores SIGTERM (Caddy and Next both handle it).
  const force = setTimeout(() => {
    for (const { name, child } of children) {
      if (!isRunning(child)) continue;
      log(`SIGTERM timeout, sending SIGKILL to ${name}`);
      try {
        child.kill("SIGKILL");
      } catch {
        // already gone
      }
    }
  }, SHUTDOWN_TIMEOUT_MS);
  force.unref();

  // Exit only after every child has been reaped. This interval is intentionally
  // not unref'd: it keeps the supervisor alive until cleanup finishes.
  const reap = setInterval(() => {
    if (children.every(({ child }) => !isRunning(child))) {
      clearInterval(reap);
      clearTimeout(force);
      process.exit(finalCode);
    }
  }, 100);
}

function spawnChild(name, command, args, extraEnv = {}) {
  log(`starting ${name}: ${command} ${args.join(" ")}`);
  const child = spawn(command, args, {
    cwd: ROOT,
    env: { ...process.env, ...extraEnv },
    stdio: ["ignore", "pipe", "pipe"],
  });

  children.push({ name, child });
  pipeLines(name, child.stdout);
  pipeLines(name, child.stderr);

  child.on("error", (error) => {
    log(`${name} failed to start: ${error.message}`);
    shutdown(1);
  });

  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    const detail = signal ? `signal ${signal}` : `code ${code}`;
    log(`${name} exited with ${detail}`);
    shutdown(code === 0 && !signal ? 0 : 1);
  });

  return child;
}

process.on("SIGTERM", () => {
  log("received SIGTERM");
  shutdown(0);
});

process.on("SIGINT", () => {
  log("received SIGINT");
  shutdown(0);
});

const nextBin = resolve(ROOT, "node_modules/next/dist/bin/next");
const relayEntry = resolve(ROOT, "src/server/relay.ts");
const skipRelay = process.env.SKIP_RELAY === "1";
const skipCaddy = process.env.SKIP_CADDY === "1";

// Validate everything before spawning, so a missing file never leaves a
// half-started process group behind.
if (!existsSync(nextBin)) {
  log(`Next.js binary not found at ${nextBin}; run npm ci and npm run build first`);
  process.exit(1);
}

if (!skipRelay && !existsSync(relayEntry)) {
  log(`relay entry not found at ${relayEntry}`);
  process.exit(1);
}

// Log the resolved contract before anything binds, so a port clash is obvious
// from the first lines of the deploy log.
log(
  `ports: public=${PUBLIC_PORT} (Caddy) app=${APP_PORT} (Next) relay=${RELAY_PORT} (relay)`,
);

spawnChild("next", process.execPath, [nextBin, "start", "-p", APP_PORT], {
  // Override the platform PORT so Next never binds the public listener.
  PORT: APP_PORT,
});

if (skipRelay) {
  log("SKIP_RELAY=1, not starting the relay");
} else {
  spawnChild("relay", process.execPath, ["--import", "tsx", "src/server/relay.ts"], {
    RELAY_PORT,
  });
}

if (skipCaddy) {
  log("SKIP_CADDY=1, not starting Caddy");
} else {
  spawnChild(
    "caddy",
    CADDY_BIN,
    ["run", "--config", "./Caddyfile", "--adapter", "caddyfile"],
    { PUBLIC_PORT, APP_PORT, RELAY_PORT },
  );
}

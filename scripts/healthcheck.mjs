#!/usr/bin/env node
/**
 * Off by One health probe.
 *
 * Used by the Docker HEALTHCHECK, by Fly's optional external monitor, and by
 * operators:
 *   node scripts/healthcheck.mjs
 *   node scripts/healthcheck.mjs http://127.0.0.1:8080/api/health
 *   HEALTH_URL=https://off-by-one.fly.dev/api/health node scripts/healthcheck.mjs
 *
 * Exits 0 when /api/health returns 2xx with `ok: true`, 1 otherwise.
 * Never prints secrets: the body is the public health payload only.
 */

const DEFAULT_TIMEOUT_MS = 4000;
const defaultPort = process.env.PUBLIC_PORT || process.env.PORT || "8080";
const url =
  process.env.HEALTH_URL ||
  process.argv[2] ||
  `http://127.0.0.1:${defaultPort}/api/health`;

const parsedTimeout = Number(process.env.HEALTH_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);
const timeoutMs =
  Number.isFinite(parsedTimeout) && parsedTimeout > 0
    ? parsedTimeout
    : DEFAULT_TIMEOUT_MS;

function fail(message) {
  console.error(`healthcheck: FAIL ${message}`);
  process.exit(1);
}

const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), timeoutMs);

try {
  const response = await fetch(url, {
    signal: controller.signal,
    cache: "no-store",
    headers: { accept: "application/json" },
  });

  const raw = await response.text();
  let payload = null;
  try {
    payload = JSON.parse(raw);
  } catch {
    payload = null;
  }

  const ok = response.ok && payload !== null && payload.ok === true;

  if (ok) {
    console.log(
      `healthcheck: OK status=${response.status} url=${url} db=${payload.db} relay=${payload.relay} uptime=${payload.uptimeSeconds}s`,
    );
    process.exit(0);
  }

  console.error(
    `healthcheck: FAIL status=${response.status} url=${url} body=${raw.slice(0, 300)}`,
  );
  process.exit(1);
} catch (error) {
  const detail =
    error && error.name === "AbortError"
      ? `timeout after ${timeoutMs}ms`
      : String(error && error.message ? error.message : error);
  fail(`unreachable url=${url} error=${detail}`);
} finally {
  clearTimeout(timer);
}

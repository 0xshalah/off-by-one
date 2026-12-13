/**
 * Deploy preflight for Off by One.
 *
 * Usage:
 *   npm run preflight
 *   npm run preflight -- --fetch
 *   npm run preflight -- --ws
 *   npm run preflight -- --fetch --ws
 *
 * Prints every configuration error and warning, optionally probes the deployed
 * health endpoint and relay socket, then exits 1 on any failure. Never prints
 * secret values.
 */

import WebSocket from "ws";
import {
  checkDeployEnv,
  type DeployCheckInput,
} from "../src/lib/deploy-preflight";

const TIMEOUT_MS = 8000;

function read(value: string | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

function readEnv(): DeployCheckInput {
  return {
    NODE_ENV: process.env.NODE_ENV,
    PUBLIC_BASE_URL: process.env.PUBLIC_BASE_URL,
    RELAY_WS_URL: process.env.RELAY_WS_URL,
    DATABASE_PATH: process.env.DATABASE_PATH,
    SESSION_COOKIE_SECRET: process.env.SESSION_COOKIE_SECRET,
    JUDGE_ACCESS_KEY: process.env.JUDGE_ACCESS_KEY,
    JUDGE_PIN: process.env.JUDGE_PIN,
    SIMULATION_MODE: process.env.SIMULATION_MODE,
    TWILIO_VALIDATE_SIGNATURE: process.env.TWILIO_VALIDATE_SIGNATURE,
  };
}

/**
 * Fetches /api/health and requires the public payload to report `ok: true`
 * and `db: "ok"`. Only prints status and those two fields.
 */
async function checkHealth(baseUrl: string): Promise<void> {
  const url = `${baseUrl}/api/health`;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
    headers: { accept: "application/json" },
  });

  const raw = await response.text();
  let payload: unknown = null;

  try {
    payload = JSON.parse(raw);
  } catch {
    payload = null;
  }

  const record =
    payload && typeof payload === "object"
      ? (payload as { ok?: unknown; db?: unknown })
      : null;

  console.log(
    `FETCH: status=${response.status} ok=${String(record?.ok)} db=${String(record?.db)}`,
  );

  if (!record) {
    throw new Error("/api/health did not return a JSON object");
  }

  if (record.ok !== true) {
    throw new Error("/api/health did not report ok=true");
  }

  if (record.db !== "ok") {
    throw new Error("/api/health did not report db=ok");
  }
}

/**
 * Opens the judge feed and waits for the relay `hello` message, then closes.
 */
function checkRelay(relayUrl: string): Promise<void> {
  const url = `${relayUrl}?role=judge`;

  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    let settled = false;

    const timer = setTimeout(() => {
      finish(new Error(`WebSocket timed out after ${TIMEOUT_MS}ms`));
    }, TIMEOUT_MS);

    function finish(error?: Error): void {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      if (!error) {
        resolve();
        return;
      }

      try {
        socket.terminate();
      } catch {
        // The socket is already gone.
      }

      reject(error);
    }

    socket.on("open", () => {
      console.log("WS: open");
    });

    socket.on("message", (data) => {
      if (settled) return;

      let payload: unknown = null;

      try {
        payload = JSON.parse(data.toString());
      } catch {
        payload = null;
      }

      const type =
        payload && typeof payload === "object"
          ? (payload as { type?: unknown }).type
          : undefined;

      if (type !== "hello") return;

      console.log("WS: hello");
      socket.close(1000, "preflight");
      finish();
    });

    socket.on("error", (error: Error) => {
      finish(new Error(`WebSocket error: ${error.message}`));
    });

    socket.on("close", (code: number) => {
      if (!settled) {
        finish(new Error(`WebSocket closed before hello (code ${code})`));
      }
    });
  });
}

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const env = readEnv();
  const result = checkDeployEnv(env);

  for (const error of result.errors) {
    console.error(`ERROR: ${error}`);
  }

  for (const warning of result.warnings) {
    console.warn(`WARN: ${warning}`);
  }

  let failed = !result.ok;

  if (args.has("--fetch")) {
    const baseUrl = read(env.PUBLIC_BASE_URL);

    if (!baseUrl) {
      console.error("ERROR: --fetch needs PUBLIC_BASE_URL");
      failed = true;
    } else {
      try {
        await checkHealth(baseUrl);
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        console.error(`ERROR: health check failed: ${detail}`);
        failed = true;
      }
    }
  }

  if (args.has("--ws")) {
    const relayUrl = read(env.RELAY_WS_URL);

    if (!relayUrl) {
      console.error("ERROR: --ws needs RELAY_WS_URL");
      failed = true;
    } else {
      try {
        await checkRelay(relayUrl);
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        console.error(`ERROR: relay check failed: ${detail}`);
        failed = true;
      }
    }
  }

  if (failed) {
    console.error("PREFLIGHT: FAIL");
    process.exitCode = 1;
  } else {
    console.log("PREFLIGHT: PASS");
    process.exitCode = 0;
  }
}

void main().catch((error) => {
  const detail = error instanceof Error ? error.message : String(error);
  console.error(`ERROR: preflight crashed: ${detail}`);
  process.exitCode = 1;
});

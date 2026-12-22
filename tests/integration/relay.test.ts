/**
 * End-to-end test for the standalone Conversation Relay bridge.
 *
 * Spawns `node --import tsx src/server/relay.ts` on a random high port with a
 * temporary SQLite database and no provider keys, then speaks the same
 * protocol Twilio sends: setup, opening line, one prompt, judge broadcast.
 * Nothing leaves localhost.
 */

import { randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";

interface RelayMessage {
  type?: string;
  last?: boolean;
  token?: string;
  role?: string;
  sessionKey?: string;
  [key: string]: unknown;
}

interface Feed {
  messages: RelayMessage[];
  waitFor: (
    predicate: (message: RelayMessage) => boolean,
    label: string,
    timeoutMs?: number,
  ) => Promise<RelayMessage>;
  close: () => void;
}

interface ExitInfo {
  code: number | null;
  signal: NodeJS.Signals | null;
}

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const databasePath = join(tmpdir(), `off-by-one-relay-${randomUUID()}.db`);
const metricsPath = join(tmpdir(), `off-by-one-relay-${randomUUID()}.jsonl`);
const sessionKey = `client:web_itest_relay_${randomUUID().slice(0, 8)}`;

let port = 0;
let child: ChildProcess | null = null;
let skipReason: string | null = null;
let stdoutText = "";
let stderrText = "";

const sockets: WebSocket[] = [];

function delay(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

function isPortFree(candidate: number): Promise<boolean> {
  return new Promise((done) => {
    const server = createServer();
    server.once("error", () => done(false));
    server.once("listening", () => server.close(() => done(true)));
    server.listen(candidate, "127.0.0.1");
  });
}

async function findFreePort(): Promise<number> {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const candidate = 19_000 + Math.floor(Math.random() * 1_000);
    if (await isPortFree(candidate)) return candidate;
  }
  throw new Error("could not find a free relay port in 19000-19999");
}

function isLoaderFailure(output: string): boolean {
  const signature = output.toLowerCase();
  return (
    signature.includes("err_unknown_file_extension") ||
    signature.includes("unknown file extension") ||
    signature.includes("cannot find package 'tsx'") ||
    signature.includes("cannot find module 'tsx'") ||
    signature.includes("err_module_not_found") ||
    signature.includes("--import") && signature.includes("not supported")
  );
}

function waitForListening(proc: ChildProcess, timeoutMs: number): Promise<void> {
  return new Promise((done, fail) => {
    const timer = setTimeout(() => {
      cleanup();
      fail(
        new Error(
          `relay did not log "listening" within ${timeoutMs}ms. stderr: ${stderrText.trim() || "(empty)"}`,
        ),
      );
    }, timeoutMs);

    function cleanup(): void {
      clearTimeout(timer);
      proc.stdout?.off("data", onData);
      proc.off("exit", onExit);
    }

    function onData(): void {
      if (stdoutText.includes("listening on ws://localhost:")) {
        cleanup();
        done();
      }
    }

    function onExit(code: number | null, signal: NodeJS.Signals | null): void {
      cleanup();
      fail(
        new Error(
          `relay exited before listening (code ${code ?? "null"}, signal ${signal ?? "null"}). stderr: ${
            stderrText.trim() || "(empty)"
          }`,
        ),
      );
    }

    proc.stdout?.on("data", onData);
    proc.once("exit", onExit);
    onData();
  });
}

async function startRelayProcess(): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    port = await findFreePort();
    stdoutText = "";
    stderrText = "";

    const proc = spawn(process.execPath, ["--import", "tsx", "src/server/relay.ts"], {
      cwd: projectRoot,
      env: {
        ...process.env,
        DATABASE_PATH: databasePath,
        METRICS_PATH: metricsPath,
        SIMULATION_MODE: "1",
        RELAY_PORT: String(port),
        PUBLIC_BASE_URL: "http://localhost:3000",
        RELAY_WS_URL: `ws://localhost:${port}`,
        GEMINI_API_KEY: "",
        OPENAI_API_KEY: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    child = proc;

    proc.stdout?.on("data", (chunk: Buffer) => {
      stdoutText += chunk.toString();
    });
    proc.stderr?.on("data", (chunk: Buffer) => {
      stderrText += chunk.toString();
    });

    try {
      await waitForListening(proc, 10_000);
      return;
    } catch (error) {
      const addressInUse = stderrText.includes("EADDRINUSE");
      await stopProcess(proc);
      child = null;
      if (addressInUse && attempt < 2) continue;
      throw error;
    }
  }
  throw new Error("relay failed to start after three port attempts");
}

function waitForExit(proc: ChildProcess, timeoutMs: number): Promise<ExitInfo | null> {
  if (proc.exitCode !== null || proc.signalCode !== null) {
    return Promise.resolve({ code: proc.exitCode, signal: proc.signalCode });
  }
  return new Promise((done) => {
    const timer = setTimeout(() => {
      proc.off("exit", onExit);
      done(null);
    }, timeoutMs);

    function onExit(code: number | null, signal: NodeJS.Signals | null): void {
      clearTimeout(timer);
      done({ code, signal });
    }

    proc.once("exit", onExit);
  });
}

async function stopProcess(proc: ChildProcess): Promise<ExitInfo | null> {
  if (proc.exitCode !== null || proc.signalCode !== null) {
    return { code: proc.exitCode, signal: proc.signalCode };
  }
  proc.kill();
  const graceful = await waitForExit(proc, 5_000);
  if (graceful) return graceful;

  proc.kill("SIGKILL");
  return waitForExit(proc, 2_000);
}

function openSocket(path: string): Promise<WebSocket> {
  return new Promise((done, fail) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`);
    sockets.push(socket);
    const timer = setTimeout(() => {
      socket.terminate();
      fail(new Error(`websocket ${path} did not open within 5000ms`));
    }, 5_000);

    socket.once("open", () => {
      clearTimeout(timer);
      done(socket);
    });
    socket.once("error", (error) => {
      clearTimeout(timer);
      fail(error);
    });
  });
}

function feedSocket(socket: WebSocket): Feed {
  const messages: RelayMessage[] = [];
  interface Waiter {
    predicate: (message: RelayMessage) => boolean;
    resolve: (message: RelayMessage) => void;
    reject: (error: Error) => void;
    timer: NodeJS.Timeout;
  }
  const waiters: Waiter[] = [];

  function settleWaiters(): void {
    for (const waiter of [...waiters]) {
      const found = messages.find(waiter.predicate);
      if (!found) continue;
      clearTimeout(waiter.timer);
      waiters.splice(waiters.indexOf(waiter), 1);
      waiter.resolve(found);
    }
  }

  socket.on("message", (raw) => {
    let message: RelayMessage;
    try {
      message = JSON.parse(raw.toString()) as RelayMessage;
    } catch {
      return;
    }
    messages.push(message);
    settleWaiters();
  });

  function failAll(error: Error): void {
    for (const waiter of waiters.splice(0)) {
      clearTimeout(waiter.timer);
      waiter.reject(error);
    }
  }

  socket.on("close", () => failAll(new Error("socket closed while waiting for a message")));
  socket.on("error", (error) => failAll(error));

  function waitFor(
    predicate: (message: RelayMessage) => boolean,
    label: string,
    timeoutMs = 8_000,
  ): Promise<RelayMessage> {
    const existing = messages.find(predicate);
    if (existing) return Promise.resolve(existing);

    return new Promise((resolvePromise, rejectPromise) => {
      const waiter: Waiter = {
        predicate,
        resolve: resolvePromise,
        reject: rejectPromise,
        timer: setTimeout(() => {
          waiters.splice(waiters.indexOf(waiter), 1);
          rejectPromise(
            new Error(`${label} timed out. messages: ${JSON.stringify(messages)}`),
          );
        }, timeoutMs),
      };
      waiters.push(waiter);
    });
  }

  function close(): void {
    failAll(new Error("feed closed"));
  }

  return { messages, waitFor, close };
}

async function removeDatabaseFiles(): Promise<void> {
  for (const suffix of ["", "-wal", "-shm"]) {
    const target = `${databasePath}${suffix}`;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      if (!existsSync(target)) break;
      try {
        rmSync(target, { force: true });
      } catch {
        // relay may still be releasing the WAL handle on Windows
      }
      if (!existsSync(target)) break;
      await delay(100);
    }
  }
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (!existsSync(metricsPath)) break;
    try {
      rmSync(metricsPath, { force: true });
    } catch {
      // retry
    }
    if (!existsSync(metricsPath)) break;
    await delay(100);
  }
}

beforeAll(async () => {
  try {
    await startRelayProcess();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (process.platform === "win32" && isLoaderFailure(stderrText)) {
      skipReason = `relay could not start with "node --import tsx" on win32: ${
        stderrText.trim().split(/\r?\n/)[0] || message
      }`;
      return;
    }
    throw error;
  }
});

afterAll(async () => {
  for (const socket of sockets.splice(0)) {
    try {
      socket.close();
    } catch {
      // already closed
    }
  }

  if (child) {
    const exit = await stopProcess(child);
    // The bridge must not outlive the test run.
    expect(exit).not.toBeNull();
    expect(exit?.code !== null || exit?.signal !== null).toBe(true);
    child = null;
  }

  await removeDatabaseFiles();
});

describe("src/server/relay.ts", () => {
  it("greets, streams a reply, broadcasts to the judge and persists the transcript", async (context) => {
    if (skipReason) {
      context.skip(skipReason);
      return;
    }

    // The judge socket has to be connected before the prompt so it receives
    // the extraction broadcasts.
    const judge = await openSocket("/?role=judge");
    const judgeFeed = feedSocket(judge);
    const hello = await judgeFeed.waitFor((message) => message.type === "hello", "judge hello");
    expect(hello.role).toBe("judge");

    const call = await openSocket(`/?session=${encodeURIComponent(sessionKey)}`);
    const callFeed = feedSocket(call);

    call.send(
      JSON.stringify({
        type: "setup",
        sessionId: "itest",
        customParameters: { session: sessionKey },
      }),
    );

    const opening = await callFeed.waitFor(
      (message) => message.type === "text" && message.last === true,
      "opening text",
    );
    expect(typeof opening.token).toBe("string");
    expect((opening.token ?? "").length).toBeGreaterThan(0);

    const beforePrompt = callFeed.messages.length;
    call.send(JSON.stringify({ type: "prompt", voicePrompt: "My name is Sam.", last: true }));

    const final = await callFeed.waitFor(
      (message) =>
        message.type === "text" &&
        message.last === true &&
        callFeed.messages.indexOf(message) >= beforePrompt,
      "final post-prompt text",
      10_000,
    );
    expect(final.last).toBe(true);

    const postPromptTexts = callFeed.messages
      .slice(beforePrompt)
      .filter((message) => message.type === "text");
    expect(postPromptTexts.length).toBeGreaterThanOrEqual(2);

    const broadcast = await judgeFeed.waitFor(
      (message) =>
        message.type !== "hello" &&
        (message.sessionKey === sessionKey || message.type === "node_added"),
      "judge broadcast event",
      10_000,
    );
    expect(broadcast.sessionKey).toBe(sessionKey);

    // Give async extraction a moment to commit, then read the same SQLite file
    // the relay child process is using.
    await delay(2_000);

    const db = new Database(databasePath, { readonly: true, fileMustExist: true });
    try {
      const turns = db
        .prepare("SELECT role, text FROM turns WHERE session_key = ? ORDER BY id")
        .all(sessionKey) as Array<{ role: string; text: string }>;
      const nodes = db
        .prepare("SELECT kind, summary FROM memory_nodes WHERE session_key = ? ORDER BY id")
        .all(sessionKey) as Array<{ kind: string; summary: string }>;

      expect(turns.some((turn) => turn.role === "caller" && turn.text.includes("Sam"))).toBe(
        true,
      );
      expect(turns.some((turn) => turn.role === "mira")).toBe(true);
      expect(nodes.length).toBeGreaterThanOrEqual(1);
      expect(nodes.some((node) => node.kind === "person")).toBe(true);
    } finally {
      db.close();
    }

    callFeed.close();
    judgeFeed.close();
    call.close();
    judge.close();
  });

  it("does not repeat the opening line on a reconnect or resumed setup", async (context) => {
    if (skipReason) {
      context.skip(skipReason);
      return;
    }

    for (const setup of [
      {
        type: "setup",
        sessionId: "itest-reconnect",
        connectionType: "reconnect",
        customParameters: { session: sessionKey },
      },
      {
        type: "setup",
        sessionId: "itest-resume",
        customParameters: { session: sessionKey, resume: "1" },
      },
    ]) {
      const call = await openSocket(`/?session=${encodeURIComponent(sessionKey)}`);
      const feed = feedSocket(call);
      call.send(JSON.stringify(setup));
      await delay(500);
      expect(feed.messages.filter((message) => message.type === "text")).toHaveLength(0);
      feed.close();
      call.close();
    }
  });
});

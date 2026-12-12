#!/usr/bin/env node
/**
 * Smoke test for the Conversation Relay bridge.
 *
 * Starts nothing itself. Run the relay first:
 *   RELAY_PORT=8091 DATABASE_PATH=./data/verify-relay.db npx tsx src/server/relay.ts
 * then:
 *   node scripts/smoke-relay.mjs
 *
 * It exercises the same protocol Twilio sends: setup, opening line, one
 * prompt, streamed text, async extraction, and the judge broadcast feed.
 */

import { resolve } from "node:path";
import WebSocket from "ws";
import Database from "better-sqlite3";

const port = Number(process.env.RELAY_PORT ?? 8091);
const sessionKey = process.env.RELAY_SMOKE_SESSION ?? "client:web_relaytest";
const databasePath = resolve(process.env.DATABASE_PATH ?? "./data/verify-relay.db");
const base = `ws://localhost:${port}`;

const deadline = setTimeout(() => {
  fail("timed out after 15s");
}, 15_000);

function fail(message) {
  clearTimeout(deadline);
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

function pass(summary) {
  clearTimeout(deadline);
  console.log(`PASS: ${JSON.stringify(summary, null, 2)}`);
  process.exit(0);
}

function waitFor(socket, predicate, label, timeoutMs = 6_000) {
  return new Promise((resolvePromise, rejectPromise) => {
    const timer = setTimeout(() => {
      socket.off("message", onMessage);
      rejectPromise(new Error(`${label} timed out`));
    }, timeoutMs);
    function onMessage(raw) {
      let message;
      try {
        message = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (predicate(message)) {
        clearTimeout(timer);
        socket.off("message", onMessage);
        resolvePromise(message);
      }
    }
    socket.on("message", onMessage);
  });
}

const judge = new WebSocket(`${base}?role=judge`);
const judgeEvents = [];
let judgeHello = false;

judge.on("message", (raw) => {
  let message;
  try {
    message = JSON.parse(raw.toString());
  } catch {
    return;
  }
  if (message.type === "hello") judgeHello = true;
  else if (message.sessionKey === sessionKey) judgeEvents.push(message);
});

judge.on("open", () => {
  const call = new WebSocket(`${base}?session=${encodeURIComponent(sessionKey)}`);
  const texts = [];
  let openingSeen = false;

  call.on("open", () => {
    call.send(
      JSON.stringify({
        type: "setup",
        sessionId: "relaytest",
        customParameters: { session: sessionKey },
      }),
    );
  });

  call.on("message", async (raw) => {
    let message;
    try {
      message = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (message.type !== "text") return;
    texts.push(message);

    if (!openingSeen && message.last === true) {
      openingSeen = true;
      call.send(
        JSON.stringify({ type: "prompt", voicePrompt: "My name is Sam.", last: true }),
      );
      return;
    }
  });

  call.on("error", (error) => fail(`call socket error: ${error.message}`));
  judge.on("error", (error) => fail(`judge socket error: ${error.message}`));

  const started = Date.now();
  const poll = setInterval(() => {
    const afterPrompt = openingSeen ? texts.length - 1 : 0;
    const finalSeen =
      openingSeen &&
      texts.some((message, index) => index > 0 && message.last === true);
    const ready =
      finalSeen &&
      afterPrompt >= 2 &&
      judgeEvents.length >= 1 &&
      Date.now() - started > 2_000;

    if (!ready && Date.now() - started < 6_000) return;
    clearInterval(poll);

    if (!openingSeen) fail("no opening text with last:true");
    if (!finalSeen) fail("no final text with last:true after prompt");
    if (afterPrompt < 2) fail(`only ${afterPrompt} post-prompt text messages`);
    if (!judgeHello) fail("judge socket did not receive hello");
    if (judgeEvents.length < 1) fail("judge socket received no broadcast events");

    try {
      const db = new Database(databasePath, { readonly: true });
      const turns = db
        .prepare("SELECT role, text FROM turns WHERE session_key = ? ORDER BY id")
        .all(sessionKey);
      const nodes = db
        .prepare("SELECT kind, summary FROM memory_nodes WHERE session_key = ? ORDER BY id")
        .all(sessionKey);
      db.close();

      if (!turns.some((turn) => turn.role === "caller" && turn.text.includes("Sam"))) {
        fail("caller turn was not persisted");
      }
      if (!turns.some((turn) => turn.role === "mira")) {
        fail("Mira turn was not persisted");
      }
      if (nodes.length < 1) fail("no memory node was persisted");

      call.close();
      judge.close();
      pass({
        port,
        sessionKey,
        databasePath,
        openingSeen,
        postPromptTextMessages: afterPrompt,
        totalTextMessages: texts.length,
        judgeHello,
        judgeBroadcasts: judgeEvents.length,
        persistedTurns: turns.length,
        persistedNodes: nodes.length,
        nodeKinds: nodes.map((node) => node.kind),
      });
    } catch (error) {
      fail(`sqlite check failed: ${error.message}`);
    }
  }, 250);
});

/**
 * Off by One standalone Conversation Relay bridge.
 *
 * Run with: npm run relay (tsx src/server/relay.ts)
 *
 * Twilio Conversation Relay connects to ws://<host>:<RELAY_PORT>?session=<key>
 * (or ?role=judge for the live Judge Dashboard feed). The bridge keeps the
 * spoken path fast and runs memory extraction asynchronously.
 */

import { pathToFileURL } from "node:url";
import { WebSocketServer, WebSocket, type RawData } from "ws";

import type {
  ChapterNumber,
  MemoryNode,
  RelayInbound,
  SessionRecord,
  Turn,
} from "../lib/types";
import { CHAPTER_TITLES } from "../lib/types";
import { loadConfig } from "../lib/config";
import {
  addMemoryNode,
  addTurn,
  getCallState,
  getOrCreateSession,
  getSession,
  listMemoryNodes,
  listRecentTurns,
  recordEvent,
  saveSession,
  setCallState,
  touchCallState,
} from "../lib/db";
import {
  advanceIfEligible,
  applyTrustDelta,
  gatesFor,
  resolveEnding,
} from "../lib/state-machine";
import { recordLatency } from "../lib/telemetry";
import {
  ENDING_SCRIPTS,
  STALL_LINES,
  buildSystemPrompt,
  openingLine,
} from "./prompts";
import { llmMode, streamMiraReply, type LlmMessage } from "./llm";
import { extractTurn } from "./extraction";

const SILENCE_MS = 8_000;
const CAP_WARNING_MS = 5 * 60_000 + 15_000;
const CAP_END_MS = 6 * 60_000;
const MAX_SESSION_KEY = 200;
const HEARTBEAT_MS = 25_000;

interface CallState {
  sessionKey: string;
  session: SessionRecord;
  chapter: ChapterNumber;
  abort: AbortController | null;
  generation: number;
  silenceTimer: NodeJS.Timeout | null;
  capWarningTimer: NodeJS.Timeout | null;
  capEndTimer: NodeJS.Timeout | null;
  silenceStrikes: number;
  errorCount: number;
  startedAt: number;
  closed: boolean;
}

const callStates = new WeakMap<WebSocket, CallState>();
const judgeSockets = new Set<WebSocket>();
const socketAlive = new WeakMap<WebSocket, boolean>();

function relayPort(): number {
  try {
    const cfg = loadConfig() as unknown as Record<string, unknown>;
    const value = cfg.relayPort ?? cfg.RELAY_PORT;
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) return numeric;
  } catch {
    // default below
  }
  return 8080;
}

function unref(timer: NodeJS.Timeout | null): void {
  if (timer && typeof timer.unref === "function") timer.unref();
}

function clearTimer(timer: NodeJS.Timeout | null): null {
  if (timer) clearTimeout(timer);
  return null;
}

function safeSend(socket: WebSocket, payload: unknown): void {
  if (socket.readyState !== WebSocket.OPEN) return;
  try {
    socket.send(typeof payload === "string" ? payload : JSON.stringify(payload));
  } catch {
    // socket closed between the check and the send
  }
}

function sendText(socket: WebSocket, token: string, last: boolean): void {
  safeSend(socket, { type: "text", token, last });
}

function sendEnd(socket: WebSocket): void {
  safeSend(socket, { type: "end" });
}

function emitEvent(sessionKey: string, type: string, detail: string): void {
  try {
    recordEvent(sessionKey, type, detail);
  } catch {
    // events are best effort and must never break the call
  }
  const createdAt = new Date().toISOString();
  const payload = {
    type,
    sessionKey,
    detail,
    at: createdAt,
    event: { type, sessionKey, detail, createdAt },
  };
  for (const judge of judgeSockets) safeSend(judge, payload);
}

function log(message: string): void {
  console.log(`[relay] ${message}`);
}

/**
 * Live call state is dashboard telemetry: a storage failure must never
 * interrupt or fail the phone call.
 */
function safeSetCallState(
  sessionKey: string,
  active: boolean,
  event: string,
  startedAt: string | null = null,
): void {
  try {
    setCallState(sessionKey, active, event, startedAt);
  } catch {
    // call state is best effort
  }
}

function safeTouchCallState(sessionKey: string, event: string): void {
  try {
    touchCallState(sessionKey, event);
  } catch {
    // call state is best effort
  }
}

function resolveSessionKey(setup: {
  customParameters?: Record<string, string>;
  from?: string;
  sessionId?: string;
}, urlSession: string | null): string {
  const custom = setup.customParameters?.session;
  const candidate = custom || urlSession || setup.from || setup.sessionId || "client:web_fallback";
  return candidate.trim().slice(0, MAX_SESSION_KEY) || "client:web_fallback";
}

function pickStallLine(chapter: ChapterNumber, index = 0): string {
  const lines = STALL_LINES[chapter] ?? STALL_LINES[1] ?? [];
  if (!lines.length) return "Sorry, this old landline keeps cutting out. Say that again?";
  return lines[Math.abs(index) % lines.length];
}

function persistMiraTurn(
  state: CallState,
  text: string,
  ttftMs: number | null,
  totalTurnMs: number | null,
): void {
  if (!text.trim()) return;
  try {
    addTurn({
      sessionKey: state.sessionKey,
      chapter: state.chapter,
      role: "mira",
      text,
      ttftMs,
      ttsFirstByteMs: null,
      totalTurnMs,
    });
  } catch {
    // transcript writes are best effort
  }
}

function sendSpoken(state: CallState, socket: WebSocket, text: string, persist: boolean): void {
  sendText(socket, text, true);
  if (persist) persistMiraTurn(state, text, null, null);
}

function disarmSilence(state: CallState): void {
  state.silenceTimer = clearTimer(state.silenceTimer);
}

function haltStream(state: CallState): void {
  state.generation += 1;
  state.abort?.abort();
  state.abort = null;
}

function armSilence(state: CallState, socket: WebSocket): void {
  disarmSilence(state);
  if (state.closed) return;
  state.silenceTimer = setTimeout(() => {
    if (state.closed) return;
    if (state.silenceStrikes === 0) {
      state.silenceStrikes = 1;
      safeTouchCallState(state.sessionKey, "silence_nudge");
      sendSpoken(state, socket, pickStallLine(state.chapter, 0), true);
      armSilence(state, socket);
      return;
    }
    state.silenceStrikes = 2;
    const line = "I will let you go, then. Take care of yourself. Goodnight.";
    sendSpoken(state, socket, line, true);
    emitEvent(state.sessionKey, "call_silence_hangup", "second consecutive 8s silence");
    safeSetCallState(state.sessionKey, false, "silence_hangup");
    sendEnd(socket);
    closeCall(state, socket, 800);
  }, SILENCE_MS);
  unref(state.silenceTimer);
}

function cleanupCall(state: CallState): void {
  state.closed = true;
  state.abort?.abort();
  state.abort = null;
  disarmSilence(state);
  state.capWarningTimer = clearTimer(state.capWarningTimer);
  state.capEndTimer = clearTimer(state.capEndTimer);
  safeSetCallState(state.sessionKey, false, "closed");
}

function closeCall(state: CallState, socket: WebSocket, delayMs: number): void {
  cleanupCall(state);
  setTimeout(() => {
    try {
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close();
      }
    } catch {
      // already gone
    }
  }, delayMs).unref();
}

function signOffLine(session: SessionRecord): string {
  if (session.chapter === 5) {
    const branch =
      session.endingBranch ??
      resolveEnding(session.trust, session.flags.factCount);
    return ENDING_SCRIPTS[branch];
  }
  return "I have to let this line go. The kitchen clock says six minutes, and it never lies. Goodnight.";
}

/** Chapter 5 is terminal: the first delivered reply is the ending. */
function markEndingDelivered(state: CallState): void {
  const fresh = getSession(state.sessionKey) ?? state.session;
  if (fresh.chapter !== 5 || fresh.flags.endingDelivered) return;
  const branch = fresh.endingBranch ?? resolveEnding(fresh.trust, fresh.flags.factCount);
  const next: SessionRecord = {
    ...fresh,
    endingBranch: branch,
    flags: { ...fresh.flags, endingDelivered: true },
  };
  const advanced = advanceIfEligible(next);
  saveSession(advanced.session);
  state.session = advanced.session;
  emitEvent(
    state.sessionKey,
    "ending_delivered",
    `${branch} (trust ${fresh.trust}, facts ${fresh.flags.factCount})`,
  );
  emitEvent(state.sessionKey, "gate_passed", "ending_delivered: Ending delivered");
}

function armCallCap(state: CallState, socket: WebSocket): void {
  state.capWarningTimer = clearTimer(state.capWarningTimer);
  state.capEndTimer = clearTimer(state.capEndTimer);

  // The cap is wall clock from the first setup, so a reconnect resumes the
  // original timers instead of restarting the six minutes.
  const elapsed = Math.max(0, Date.now() - state.startedAt);
  const warningDelay = Math.max(0, CAP_WARNING_MS - elapsed);
  const endDelay = Math.max(0, CAP_END_MS - elapsed);

  state.capWarningTimer = setTimeout(() => {
    if (state.closed) return;
    haltStream(state);
    safeTouchCallState(state.sessionKey, "cap_warning");
    sendSpoken(
      state,
      socket,
      "Five minutes and change. If there is something you need to say, say it now.",
      true,
    );
    emitEvent(state.sessionKey, "call_cap_warning", "5:15 warning delivered");
  }, warningDelay);
  unref(state.capWarningTimer);

  state.capEndTimer = setTimeout(() => {
    if (state.closed) return;
    haltStream(state);
    if (state.chapter === 5) markEndingDelivered(state);
    const latest = getSession(state.sessionKey) ?? state.session;
    const line = signOffLine(latest);
    sendSpoken(state, socket, line, true);
    emitEvent(state.sessionKey, "call_capped", "6 minute cap reached");
    safeSetCallState(state.sessionKey, false, "call_capped");
    sendEnd(socket);
    closeCall(state, socket, 1_000);
  }, endDelay);
  unref(state.capEndTimer);
}

function buildMessages(state: CallState, callerText: string, turns: Turn[]): LlmMessage[] {
  const messages: LlmMessage[] = turns
    .filter((turn) => turn.text.trim().length > 0)
    .map((turn) => ({
      role: turn.role === "caller" ? "user" : "assistant",
      content: turn.text,
    }));
  const last = messages[messages.length - 1];
  if (!last || last.role !== "user" || last.content.trim() !== callerText.trim()) {
    messages.push({ role: "user", content: callerText });
  }
  return messages;
}

async function applyExtraction(
  state: CallState,
  callerText: string,
  miraText: string,
  chapter: ChapterNumber,
): Promise<void> {
  const sessionAtTurn = getSession(state.sessionKey);
  if (!sessionAtTurn) return;

  let result;
  try {
    result = await extractTurn({
      session: sessionAtTurn,
      callerText,
      miraText,
      chapter,
    });
  } catch {
    return;
  }

  try {
    const fresh = getSession(state.sessionKey);
    if (!fresh) return;

    const beforePassed = new Set(
      gatesFor(fresh)
        .filter((gate) => gate.status === "passed")
        .map((gate) => gate.id),
    );

    let updated: SessionRecord = { ...fresh, flags: { ...fresh.flags } };
    const nodeDetails: string[] = [];

    for (const node of result.nodes.slice(0, 3)) {
      try {
        addMemoryNode({ ...node, sessionKey: state.sessionKey });
        nodeDetails.push(`${node.kind}: ${node.summary}`);
      } catch {
        // duplicate or invalid node, keep going
      }
    }

    if (result.callerName && !updated.callerName) {
      updated.callerName = result.callerName;
    }

    const nodes: MemoryNode[] = listMemoryNodes(state.sessionKey);
    updated.flags.factCount = nodes.filter(
      (node) => node.kind !== "person" && node.confidence >= 0.5,
    ).length;
    if (result.flags.opinionCaptured) updated.flags.opinionCaptured = true;
    if (result.flags.calmed) updated.flags.calmed = true;
    if (result.flags.escalated) updated.flags.escalated = true;

    let trustDetail = "";
    if (result.trustDelta !== 0) {
      const before = updated.trust;
      updated = applyTrustDelta(updated, result.trustDelta);
      trustDetail = `${result.trustDelta > 0 ? "+" : ""}${result.trustDelta} (${before} to ${updated.trust})`;
    }

    const advanced = advanceIfEligible(updated);
    updated = advanced.session;

    saveSession(updated);

    for (const detail of nodeDetails) emitEvent(state.sessionKey, "node_added", detail);
    if (trustDetail) emitEvent(state.sessionKey, "trust_updated", trustDetail);
    if (advanced.advanced) {
      emitEvent(
        state.sessionKey,
        "chapter_advanced",
        `chapter ${updated.chapter} (${CHAPTER_TITLES[updated.chapter]})`,
      );
    }

    for (const gate of gatesFor(updated)) {
      if (gate.status === "passed" && !beforePassed.has(gate.id)) {
        emitEvent(state.sessionKey, "gate_passed", `${gate.id}: ${gate.label}`);
      }
    }

    state.session = updated;
    state.chapter = updated.chapter;
  } catch {
    // extraction is a sidecar; a failure must not affect the call
  }
}

async function handleSetup(socket: WebSocket, inbound: RelayInbound, urlSession: string | null): Promise<void> {
  const setup = inbound as Extract<RelayInbound, { type: "setup" }>;
  const sessionKey = resolveSessionKey(setup, urlSession);

  // Read the persisted timer before cleanup touches the row. A reconnect keeps
  // the original start so the six minute cap is wall clock, not per socket.
  let existingCallState: ReturnType<typeof getCallState> = null;
  try {
    existingCallState = getCallState(sessionKey);
  } catch {
    // call state is best effort
  }

  let startedAtMs = Date.now();
  if (existingCallState?.active && existingCallState.startedAt) {
    const parsed = Date.parse(existingCallState.startedAt);
    if (Number.isFinite(parsed)) startedAtMs = parsed;
  }

  let state = callStates.get(socket);
  if (state) cleanupCall(state);

  const session = getOrCreateSession(sessionKey);
  const startedAtIso = new Date(startedAtMs).toISOString();
  safeSetCallState(sessionKey, true, "setup", startedAtIso);
  state = {
    sessionKey,
    session,
    chapter: session.chapter,
    abort: null,
    generation: 0,
    silenceTimer: null,
    capWarningTimer: null,
    capEndTimer: null,
    silenceStrikes: 0,
    errorCount: 0,
    startedAt: startedAtMs,
    closed: false,
  };
  callStates.set(socket, state);

  log(
    `setup session=${sessionKey} chapter=${session.chapter} call=${setup.callSid ?? "unknown"}`,
  );
  try {
    recordEvent(
      sessionKey,
      "relay_setup",
      JSON.stringify({
        callSid: setup.callSid ?? null,
        sessionId: setup.sessionId ?? null,
        connectionType: (setup as { connectionType?: string }).connectionType ?? null,
      }),
    );
  } catch {
    // diagnostics must never break a call
  }

  const line = openingLine(session.chapter);
  sendSpoken(state, socket, line, true);
  armCallCap(state, socket);
  armSilence(state, socket);
}

async function handlePrompt(socket: WebSocket, inbound: RelayInbound): Promise<void> {
  const prompt = inbound as Extract<RelayInbound, { type: "prompt" }>;
  const callerText = (prompt.voicePrompt ?? "").trim();
  const state = callStates.get(socket);
  if (!state || state.closed) return;
  if (!callerText) return;

  disarmSilence(state);
  state.silenceStrikes = 0;

  state.abort?.abort();
  state.abort = null;
  state.generation += 1;
  const generation = state.generation;

  const fresh = getSession(state.sessionKey) ?? state.session;
  state.session = fresh;
  state.chapter = fresh.chapter;

  try {
    addTurn({
      sessionKey: state.sessionKey,
      chapter: state.chapter,
      role: "caller",
      text: callerText,
    });
  } catch {
    // keep speaking even if the transcript write fails
  }

  safeTouchCallState(state.sessionKey, "prompt");

  const nodes = listMemoryNodes(state.sessionKey);
  const recentTurns = listRecentTurns(state.sessionKey, 12);
  const system = buildSystemPrompt({
    chapter: state.chapter,
    session: fresh,
    nodes,
    recentTurns,
  });
  const messages = buildMessages(state, callerText, recentTurns);

  const controller = new AbortController();
  state.abort = controller;
  const startedAt = Date.now();
  let ttftMs = 0;
  let full = "";
  let usedStall = false;

  try {
    for await (const chunk of streamMiraReply({
      system,
      messages,
      signal: controller.signal,
      maxTokens: 220,
      onProviderEvent: (event) => {
        try {
          recordEvent(state.sessionKey, "llm_provider", JSON.stringify(event));
        } catch {
          // diagnostics must never break a reply
        }
      },
    })) {
      if (state.generation !== generation || controller.signal.aborted) return;
      if (!chunk) continue;
      if (!full) ttftMs = Date.now() - startedAt;
      full += chunk;
      sendText(socket, chunk, false);
    }

    if (state.generation !== generation || controller.signal.aborted) return;

    if (!full.trim()) {
      full = pickStallLine(state.chapter, 0);
      usedStall = true;
      ttftMs = Date.now() - startedAt;
      sendText(socket, full, false);
    }

    sendText(socket, "", true);
    const totalTurnMs = Date.now() - startedAt;
    persistMiraTurn(state, full, ttftMs, totalTurnMs);
    safeTouchCallState(state.sessionKey, "reply");
    if (state.chapter === 5 && !usedStall) markEndingDelivered(state);

    try {
      recordLatency({
        sessionKey: state.sessionKey,
        chapter: state.chapter,
        ttftMs,
        ttsFirstByteMs: 0,
        totalTurnMs,
        provider: llmMode(),
        recordedAt: new Date().toISOString(),
      });
    } catch {
      // telemetry is best effort
    }

    state.session = getSession(state.sessionKey) ?? state.session;
    armSilence(state, socket);
    void applyExtraction(state, callerText, full, state.chapter);
  } catch {
    if (controller.signal.aborted || state.generation !== generation) return;
    const line = pickStallLine(state.chapter, state.errorCount);
    state.errorCount += 1;
    sendText(socket, line, true);
    persistMiraTurn(state, line, null, null);
    emitEvent(state.sessionKey, "relay_error", "reply stream failed, stall line used");
    safeTouchCallState(state.sessionKey, "relay_error");
    armSilence(state, socket);
  } finally {
    if (state.abort === controller) state.abort = null;
  }
}

function handleInterrupt(socket: WebSocket, inbound: RelayInbound): void {
  const state = callStates.get(socket);
  if (!state) return;
  const interrupt = inbound as Extract<RelayInbound, { type: "interrupt" }>;
  haltStream(state);
  disarmSilence(state);
  state.silenceStrikes = 0;
  emitEvent(
    state.sessionKey,
    "barge_in",
    interrupt.utteranceUntilInterrupt?.slice(0, 200) || "caller interrupted",
  );
}

function handleErrorEvent(socket: WebSocket): void {
  const state = callStates.get(socket);
  const chapter = state?.chapter ?? 1;
  const line = pickStallLine(chapter, state?.errorCount ?? 0);
  if (state) {
    state.errorCount += 1;
    sendSpoken(state, socket, line, true);
    emitEvent(state.sessionKey, "relay_error", "Conversation Relay reported an error");
    safeTouchCallState(state.sessionKey, "relay_error");
    armSilence(state, socket);
  } else {
    sendText(socket, line, true);
  }
}

async function routeInbound(
  socket: WebSocket,
  inbound: RelayInbound,
  urlSession: string | null,
): Promise<void> {
  switch (inbound.type) {
    case "connected":
      log(`connected protocol=${inbound.protocol ?? "unknown"} version=${inbound.version ?? "unknown"}`);
      return;
    case "setup":
      await handleSetup(socket, inbound, urlSession);
      return;
    case "prompt":
      await handlePrompt(socket, inbound);
      return;
    case "interrupt":
      handleInterrupt(socket, inbound);
      return;
    case "error":
      handleErrorEvent(socket);
      return;
    case "dtmf":
      log(`dtmf digit=${inbound.digit}`);
      return;
    default:
      return;
  }
}

export function startRelay(
  port?: number,
  options?: { heartbeatMs?: number },
): WebSocketServer {
  const listenPort = port ?? relayPort();
  const heartbeatMs = options?.heartbeatMs ?? HEARTBEAT_MS;
  const server = new WebSocketServer({ port: listenPort });

  server.on("connection", (socket, request) => {
    socketAlive.set(socket, true);
    socket.on("pong", () => socketAlive.set(socket, true));
    socket.on("close", () => socketAlive.delete(socket));
    socket.on("error", () => socketAlive.delete(socket));

    let url: URL;
    try {
      url = new URL(request.url ?? "/", "http://localhost");
    } catch {
      url = new URL("http://localhost/");
    }

    if (url.searchParams.get("role") === "judge") {
      judgeSockets.add(socket);
      safeSend(socket, { type: "hello", role: "judge" });
      socket.on("close", () => judgeSockets.delete(socket));
      socket.on("error", () => judgeSockets.delete(socket));
      return;
    }

    const urlSession = url.searchParams.get("session");
    if (urlSession) {
      try {
        recordEvent(
          urlSession.slice(0, MAX_SESSION_KEY),
          "relay_ws_connected",
          "Incoming Twilio Conversation Relay WebSocket handshake",
        );
      } catch {
        // diagnostics must never break a call
      }
    }

    socket.on("message", (raw: RawData) => {
      let inbound: RelayInbound;
      try {
        inbound = JSON.parse(raw.toString()) as RelayInbound;
      } catch {
        log("received invalid JSON, ignoring");
        return;
      }
      if (!inbound || typeof inbound !== "object" || typeof inbound.type !== "string") return;
      void routeInbound(socket, inbound, urlSession).catch(() => {
        handleErrorEvent(socket);
      });
    });

    socket.on("close", () => {
      const state = callStates.get(socket);
      if (state) cleanupCall(state);
      callStates.delete(socket);
    });

    socket.on("error", () => {
      const state = callStates.get(socket);
      if (state) cleanupCall(state);
    });
  });

  server.on("error", (error) => {
    log(`server error: ${error.message}`);
  });

  // Ping every client, judge or call, and drop sockets that missed a full
  // heartbeat window. Twilio reconnects promptly once a dead peer is gone.
  const heartbeat = setInterval(() => {
    for (const socket of server.clients) {
      if (socketAlive.get(socket) === false) {
        try {
          socket.terminate();
        } catch {
          // already gone
        }
        continue;
      }
      socketAlive.set(socket, false);
      try {
        socket.ping();
      } catch {
        // socket closed between the check and the ping
      }
    }
  }, heartbeatMs);
  unref(heartbeat);

  server.on("close", () => {
    clearInterval(heartbeat);
  });

  log(`listening on ws://localhost:${listenPort}`);
  return server;
}

function isMainModule(): boolean {
  try {
    const entry = process.argv[1];
    if (!entry) return false;
    return pathToFileURL(entry).href === import.meta.url;
  } catch {
    return false;
  }
}

if (isMainModule()) {
  startRelay();
}

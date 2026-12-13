/**
 * SQLite access for Off by One.
 *
 * All functions are synchronous because better-sqlite3 is synchronous. The
 * connection is opened lazily so importing this module from the relay, a route
 * bundle or a test never touches the filesystem until it is actually needed.
 */

import Database from "better-sqlite3";
import { loadConfig } from "./config";
import { SCHEMA_SQL } from "./schema";
import { CHAPTER_CONFIG, gatesFor, judgePreset } from "./state-machine";
import type {
  ActiveConfig,
  CallStateRecord,
  ChapterNumber,
  EndingBranch,
  JudgeEvent,
  JudgeSeedVariant,
  MemoryKind,
  MemoryNode,
  MemoryNodeInput,
  SessionFlags,
  SessionRecord,
  Turn,
  TurnInput,
  TurnRole,
} from "./types";

interface SessionRow {
  session_key: string;
  chapter: number;
  trust: number;
  caller_name: string | null;
  ending_branch: string | null;
  active_config_json: string;
  flags_json: string;
  created_at: string;
  updated_at: string;
}

interface MemoryNodeRow {
  id: number;
  session_key: string;
  kind: string;
  summary: string;
  verbatim: string;
  chapter: number;
  confidence: number;
  created_at: string;
}

interface TurnRow {
  id: number;
  session_key: string;
  chapter: number;
  role: string;
  text: string;
  ttft_ms: number | null;
  tts_first_byte_ms: number | null;
  total_turn_ms: number | null;
  created_at: string;
}

interface JudgeEventRow {
  id: number;
  session_key: string;
  type: string;
  detail: string;
  created_at: string;
}

interface CallStateRow {
  session_key: string;
  active: number;
  started_at: string | null;
  updated_at: string;
  last_event: string | null;
}

const ZERO_FLAGS: SessionFlags = {
  factCount: 0,
  opinionCaptured: false,
  calmed: false,
  escalated: false,
  endingDelivered: false,
};

const SEED_CALLER_NAME = "Alex";

let singleton: Database.Database | null = null;
let singletonPath: string | null = null;
let testOverride = false;

function nowIso(): string {
  return new Date().toISOString();
}

function readSchemaSql(): string {
  return SCHEMA_SQL;
}

function parseActiveConfig(raw: string): ActiveConfig {
  try {
    const parsed = JSON.parse(raw) as Partial<ActiveConfig>;
    return { ...CHAPTER_CONFIG[1], ...parsed };
  } catch {
    return { ...CHAPTER_CONFIG[1] };
  }
}

function parseFlags(raw: string): SessionFlags {
  try {
    const parsed = JSON.parse(raw) as Partial<SessionFlags>;
    return { ...ZERO_FLAGS, ...parsed };
  } catch {
    return { ...ZERO_FLAGS };
  }
}

function rowToSession(row: SessionRow): SessionRecord {
  return {
    sessionKey: row.session_key,
    chapter: row.chapter as ChapterNumber,
    trust: row.trust,
    callerName: row.caller_name,
    endingBranch: row.ending_branch as EndingBranch | null,
    activeConfig: parseActiveConfig(row.active_config_json),
    flags: parseFlags(row.flags_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToNode(row: MemoryNodeRow): MemoryNode {
  return {
    id: row.id,
    sessionKey: row.session_key,
    kind: row.kind as MemoryKind,
    summary: row.summary,
    verbatim: row.verbatim,
    chapter: row.chapter as ChapterNumber,
    confidence: row.confidence,
    createdAt: row.created_at,
  };
}

function rowToTurn(row: TurnRow): Turn {
  return {
    id: row.id,
    sessionKey: row.session_key,
    chapter: row.chapter as ChapterNumber,
    role: row.role as TurnRole,
    text: row.text,
    ttftMs: row.ttft_ms,
    ttsFirstByteMs: row.tts_first_byte_ms,
    totalTurnMs: row.total_turn_ms,
    createdAt: row.created_at,
  };
}

function rowToEvent(row: JudgeEventRow): JudgeEvent {
  return {
    id: row.id,
    sessionKey: row.session_key,
    type: row.type,
    detail: row.detail,
    createdAt: row.created_at,
  };
}

function rowToCallState(row: CallStateRow): CallStateRecord {
  return {
    sessionKey: row.session_key,
    active: row.active !== 0,
    startedAt: row.started_at,
    updatedAt: row.updated_at,
    lastEvent: row.last_event,
  };
}

export function openDatabase(databasePath: string): Database.Database {
  const db = new Database(databasePath);
  db.exec(readSchemaSql());
  return db;
}

export function getDb(): Database.Database {
  if (testOverride && singleton) return singleton;

  const databasePath = loadConfig().databasePath;
  if (!singleton || singletonPath !== databasePath) {
    if (singleton) singleton.close();
    singleton = openDatabase(databasePath);
    singletonPath = databasePath;
  }
  return singleton;
}

/**
 * Test-only hook. Installs an already-open database as the singleton, or
 * clears the override so the next `getDb()` call follows normal config.
 * Production code never calls this.
 */
export function __setDbForTests(db: Database.Database | null): void {
  if (singleton && singleton !== db) {
    try {
      singleton.close();
    } catch {
      // Already closed by the caller; nothing to do.
    }
  }
  singleton = db;
  singletonPath = null;
  testOverride = db !== null;
}

export function getSession(sessionKey: string): SessionRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM sessions WHERE session_key = ?")
    .get(sessionKey) as SessionRow | undefined;
  return row ? rowToSession(row) : null;
}

export function getOrCreateSession(sessionKey: string): SessionRecord {
  const existing = getSession(sessionKey);
  if (existing) return existing;

  const db = getDb();
  const timestamp = nowIso();
  db.prepare(
    `INSERT OR IGNORE INTO sessions
       (session_key, chapter, trust, caller_name, ending_branch,
        active_config_json, flags_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    sessionKey,
    1,
    10,
    null,
    null,
    JSON.stringify(CHAPTER_CONFIG[1]),
    JSON.stringify(ZERO_FLAGS),
    timestamp,
    timestamp,
  );

  const created = getSession(sessionKey);
  if (!created) {
    throw new Error(`Failed to create session ${sessionKey}`);
  }
  return created;
}

export function saveSession(session: SessionRecord): void {
  const db = getDb();
  const timestamp = nowIso();
  const createdAt = session.createdAt || timestamp;

  db.prepare(
    `INSERT INTO sessions
       (session_key, chapter, trust, caller_name, ending_branch,
        active_config_json, flags_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(session_key) DO UPDATE SET
       chapter = excluded.chapter,
       trust = excluded.trust,
       caller_name = excluded.caller_name,
       ending_branch = excluded.ending_branch,
       active_config_json = excluded.active_config_json,
       flags_json = excluded.flags_json,
       updated_at = excluded.updated_at`,
  ).run(
    session.sessionKey,
    session.chapter,
    Math.round(session.trust),
    session.callerName,
    session.endingBranch,
    JSON.stringify(session.activeConfig),
    JSON.stringify(session.flags),
    createdAt,
    timestamp,
  );
}

export function addMemoryNode(input: MemoryNodeInput): MemoryNode {
  const db = getDb();
  const createdAt = nowIso();
  const confidence = input.confidence ?? 0.8;

  const result = db.prepare(
    `INSERT INTO memory_nodes
       (session_key, kind, summary, verbatim, chapter, confidence, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    input.sessionKey,
    input.kind,
    input.summary,
    input.verbatim,
    input.chapter,
    confidence,
    createdAt,
  );

  const row = db
    .prepare("SELECT * FROM memory_nodes WHERE id = ?")
    .get(Number(result.lastInsertRowid)) as MemoryNodeRow | undefined;
  if (!row) {
    throw new Error("Failed to read back inserted memory node");
  }
  return rowToNode(row);
}

export function listMemoryNodes(
  sessionKey: string,
  kinds?: MemoryKind[],
): MemoryNode[] {
  const db = getDb();

  if (kinds && kinds.length > 0) {
    const placeholders = kinds.map(() => "?").join(", ");
    const rows = db
      .prepare(
        `SELECT * FROM memory_nodes
         WHERE session_key = ? AND kind IN (${placeholders})
         ORDER BY id ASC`,
      )
      .all(sessionKey, ...kinds) as MemoryNodeRow[];
    return rows.map(rowToNode);
  }

  const rows = db
    .prepare("SELECT * FROM memory_nodes WHERE session_key = ? ORDER BY id ASC")
    .all(sessionKey) as MemoryNodeRow[];
  return rows.map(rowToNode);
}

export function countFacts(sessionKey: string): number {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT COUNT(*) AS count FROM memory_nodes
       WHERE session_key = ? AND kind != 'person' AND confidence >= 0.5`,
    )
    .get(sessionKey) as { count: number } | undefined;
  return row ? row.count : 0;
}

export function addTurn(input: TurnInput): Turn {
  const db = getDb();
  const createdAt = nowIso();

  const result = db.prepare(
    `INSERT INTO turns
       (session_key, chapter, role, text, ttft_ms, tts_first_byte_ms,
        total_turn_ms, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    input.sessionKey,
    input.chapter,
    input.role,
    input.text,
    input.ttftMs ?? null,
    input.ttsFirstByteMs ?? null,
    input.totalTurnMs ?? null,
    createdAt,
  );

  const row = db
    .prepare("SELECT * FROM turns WHERE id = ?")
    .get(Number(result.lastInsertRowid)) as TurnRow | undefined;
  if (!row) {
    throw new Error("Failed to read back inserted turn");
  }
  return rowToTurn(row);
}

export function listRecentTurns(sessionKey: string, limit = 12): Turn[] {
  const db = getDb();
  const safeLimit = Math.max(1, Math.floor(limit));
  const rows = db
    .prepare("SELECT * FROM turns WHERE session_key = ? ORDER BY id DESC LIMIT ?")
    .all(sessionKey, safeLimit) as TurnRow[];
  return rows.map(rowToTurn).reverse();
}

/** Every turn for a session in chronological order, with no cap. */
export function listAllTurns(sessionKey: string): Turn[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM turns WHERE session_key = ? ORDER BY id ASC")
    .all(sessionKey) as TurnRow[];
  return rows.map(rowToTurn);
}

export function recordEvent(sessionKey: string, type: string, detail: string): JudgeEvent {
  const db = getDb();
  const createdAt = nowIso();

  const result = db.prepare(
    `INSERT INTO judge_events (session_key, type, detail, created_at)
     VALUES (?, ?, ?, ?)`,
  ).run(sessionKey, type, detail, createdAt);

  const row = db
    .prepare("SELECT * FROM judge_events WHERE id = ?")
    .get(Number(result.lastInsertRowid)) as JudgeEventRow | undefined;
  if (!row) {
    throw new Error("Failed to read back inserted judge event");
  }
  return rowToEvent(row);
}

export function listEvents(sessionKey: string, limit = 50): JudgeEvent[] {
  const db = getDb();
  const safeLimit = Math.max(1, Math.floor(limit));
  const rows = db
    .prepare("SELECT * FROM judge_events WHERE session_key = ? ORDER BY id DESC LIMIT ?")
    .all(sessionKey, safeLimit) as JudgeEventRow[];
  return rows.map(rowToEvent).reverse();
}

export function getCallState(sessionKey: string): CallStateRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM call_state WHERE session_key = ?")
    .get(sessionKey) as CallStateRow | undefined;
  return row ? rowToCallState(row) : null;
}

/**
 * Upsert the live call state for a session.
 *
 * Starting a call keeps the original start when it already exists so the
 * dashboard timer stays honest across reconnects. Ending a call freezes the
 * start time (or leaves it null when the call never started) so the last
 * duration remains readable.
 */
export function setCallState(
  sessionKey: string,
  active: boolean,
  event: string,
  startedAt: string | null = null,
): void {
  const db = getDb();
  const timestamp = nowIso();
  const existing = getCallState(sessionKey);
  const start = active
    ? startedAt ?? existing?.startedAt ?? timestamp
    : existing?.startedAt ?? null;

  db.prepare(
    `INSERT INTO call_state (session_key, active, started_at, updated_at, last_event)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(session_key) DO UPDATE SET
       active = excluded.active,
       started_at = excluded.started_at,
       updated_at = excluded.updated_at,
       last_event = excluded.last_event`,
  ).run(sessionKey, active ? 1 : 0, start, timestamp, event);
}

/**
 * Heartbeat-style update: marks the session active only when it has no row,
 * then refreshes the timestamp and event without changing `active`.
 */
export function touchCallState(sessionKey: string, event: string): void {
  const db = getDb();
  const timestamp = nowIso();

  db.prepare(
    `INSERT INTO call_state (session_key, active, started_at, updated_at, last_event)
     VALUES (?, 1, ?, ?, ?)
     ON CONFLICT(session_key) DO UPDATE SET
       started_at = COALESCE(call_state.started_at, excluded.started_at),
       updated_at = excluded.updated_at,
       last_event = excluded.last_event`,
  ).run(sessionKey, timestamp, timestamp, event);
}

export function clearCallState(sessionKey: string): void {
  const db = getDb();
  db.prepare("DELETE FROM call_state WHERE session_key = ?").run(sessionKey);
}

export function resetSession(sessionKey: string): void {
  const db = getDb();
  const existing = getSession(sessionKey);
  if (!existing) return;

  const timestamp = nowIso();
  const reset = db.transaction(() => {
    db.prepare("DELETE FROM memory_nodes WHERE session_key = ?").run(sessionKey);
    db.prepare("DELETE FROM turns WHERE session_key = ?").run(sessionKey);
    db.prepare("DELETE FROM judge_events WHERE session_key = ?").run(sessionKey);
    db.prepare("DELETE FROM call_state WHERE session_key = ?").run(sessionKey);
    db.prepare(
      `UPDATE sessions SET
         chapter = 1,
         trust = 10,
         caller_name = NULL,
         ending_branch = NULL,
         active_config_json = ?,
         flags_json = ?,
         updated_at = ?
       WHERE session_key = ?`,
    ).run(
      JSON.stringify(CHAPTER_CONFIG[1]),
      JSON.stringify(ZERO_FLAGS),
      timestamp,
      sessionKey,
    );
  });

  reset();
}

interface SeedTurn {
  role: TurnRole;
  text: string;
}

const SEED_TURNS: Record<ChapterNumber, SeedTurn[]> = {
  1: [
    { role: "caller", text: "Sorry, is this the Halvorsen place?" },
    { role: "mira", text: "It is. Who did you mean to call?" },
    { role: "caller", text: "I must have read the number wrong. Sorry to bother you." },
    { role: "mira", text: "You are not bothering me. The box is smudged. Give me a second." },
  ],
  2: [
    { role: "caller", text: "It's Alex. I called back. I hope that's all right." },
    {
      role: "mira",
      text: "You were just the first person all week who didn't ask what the house is worth.",
    },
    { role: "caller", text: "I am two streets from the cannery. The horn goes off at midnight." },
  ],
  3: [
    { role: "caller", text: "You said your father left a note?" },
    {
      role: "mira",
      text: "A line about a tide chart and page eleven. I keep reading it like it will explain itself.",
    },
    { role: "caller", text: "I will call you back tomorrow. Same time, if the line still works." },
  ],
  4: [
    { role: "caller", text: "You sound like you are outside." },
    { role: "mira", text: "There's a buyer at the door. He says the offer expires tonight." },
    { role: "caller", text: "Do you want me to stay on the line?" },
    { role: "mira", text: "Yes. Just talk for a minute. Anything at all." },
  ],
  5: [
    { role: "caller", text: "It's Alex. This may be the last call." },
    { role: "mira", text: "I have been standing by the mailbox for ten minutes." },
    { role: "caller", text: "What are you going to do?" },
    { role: "mira", text: "I think you already know." },
  ],
};

export function seedChapter(
  sessionKey: string,
  chapter: ChapterNumber,
  variant: JudgeSeedVariant = "default",
): SessionRecord {
  const db = getDb();
  getOrCreateSession(sessionKey);

  const preset = judgePreset(chapter, variant);
  const timestamp = nowIso();
  const callerName = chapter === 1 ? null : SEED_CALLER_NAME;
  const flags: SessionFlags = { ...preset.flags };
  const turns = SEED_TURNS[chapter];

  const sessionForGates: SessionRecord = {
    sessionKey,
    chapter,
    trust: preset.trust,
    callerName,
    endingBranch: null,
    activeConfig: CHAPTER_CONFIG[chapter],
    flags,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const passedGates = gatesFor(sessionForGates).filter(
    (gate) => gate.status === "passed",
  );

  const seed = db.transaction(() => {
    db.prepare("DELETE FROM memory_nodes WHERE session_key = ?").run(sessionKey);
    db.prepare("DELETE FROM turns WHERE session_key = ?").run(sessionKey);
    db.prepare("DELETE FROM judge_events WHERE session_key = ?").run(sessionKey);
    db.prepare("DELETE FROM call_state WHERE session_key = ?").run(sessionKey);

    db.prepare(
      `UPDATE sessions SET
         chapter = ?,
         trust = ?,
         caller_name = ?,
         ending_branch = NULL,
         active_config_json = ?,
         flags_json = ?,
         updated_at = ?
       WHERE session_key = ?`,
    ).run(
      chapter,
      preset.trust,
      callerName,
      JSON.stringify(CHAPTER_CONFIG[chapter]),
      JSON.stringify(flags),
      timestamp,
      sessionKey,
    );

    const insertNode = db.prepare(
      `INSERT INTO memory_nodes
         (session_key, kind, summary, verbatim, chapter, confidence, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const node of preset.nodes) {
      insertNode.run(
        sessionKey,
        node.kind,
        node.summary,
        node.verbatim,
        node.chapter,
        node.confidence ?? 0.8,
        timestamp,
      );
    }

    const insertTurn = db.prepare(
      `INSERT INTO turns
         (session_key, chapter, role, text, ttft_ms, tts_first_byte_ms,
          total_turn_ms, created_at)
       VALUES (?, ?, ?, ?, NULL, NULL, NULL, ?)`,
    );
    for (const turn of turns) {
      insertTurn.run(sessionKey, chapter, turn.role, turn.text, timestamp);
    }

    const insertEvent = db.prepare(
      `INSERT INTO judge_events (session_key, type, detail, created_at)
       VALUES (?, ?, ?, ?)`,
    );
    insertEvent.run(
      sessionKey,
      "seed",
      `Seeded chapter ${chapter} with ${variant} preset`,
      timestamp,
    );
    for (const gate of passedGates) {
      insertEvent.run(
        sessionKey,
        "gate_passed",
        `${gate.id}: ${gate.label}`,
        timestamp,
      );
    }
    insertEvent.run(
      sessionKey,
      "trust_updated",
      `Trust set to ${preset.trust}`,
      timestamp,
    );
  });

  seed();

  const seeded = getSession(sessionKey);
  if (!seeded) {
    throw new Error(`Failed to seed session ${sessionKey}`);
  }
  return seeded;
}

export function listSessions(limit = 50): SessionRecord[] {
  const db = getDb();
  const safeLimit = Math.max(1, Math.floor(limit));
  const rows = db
    .prepare("SELECT * FROM sessions ORDER BY updated_at DESC LIMIT ?")
    .all(safeLimit) as SessionRow[];
  return rows.map(rowToSession);
}

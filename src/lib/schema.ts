/**
 * Runtime copy of schema.sql.
 *
 * The DDL is inlined so the Next.js server bundle does not depend on reading a
 * .sql file from disk at request time. Keep it in sync with schema.sql, which
 * remains the human-readable reference.
 */

export const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS sessions (
  session_key TEXT PRIMARY KEY,
  chapter INTEGER NOT NULL DEFAULT 1 CHECK (chapter BETWEEN 1 AND 5),
  trust INTEGER NOT NULL DEFAULT 10 CHECK (trust BETWEEN 0 AND 100),
  caller_name TEXT,
  ending_branch TEXT,
  active_config_json TEXT NOT NULL DEFAULT '{}',
  flags_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS memory_nodes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_key TEXT NOT NULL REFERENCES sessions(session_key) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('person', 'place', 'promise', 'contradiction', 'object')),
  summary TEXT NOT NULL,
  verbatim TEXT NOT NULL,
  chapter INTEGER NOT NULL,
  confidence REAL NOT NULL DEFAULT 0.8,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS turns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_key TEXT NOT NULL REFERENCES sessions(session_key) ON DELETE CASCADE,
  chapter INTEGER NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('caller', 'mira')),
  text TEXT NOT NULL,
  ttft_ms INTEGER,
  tts_first_byte_ms INTEGER,
  total_turn_ms INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS judge_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_key TEXT NOT NULL REFERENCES sessions(session_key) ON DELETE CASCADE,
  type TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS call_state (
  session_key TEXT PRIMARY KEY REFERENCES sessions(session_key) ON DELETE CASCADE,
  active INTEGER NOT NULL DEFAULT 0,
  started_at TEXT,
  updated_at TEXT NOT NULL,
  last_event TEXT
);

CREATE INDEX IF NOT EXISTS idx_memory_nodes_session
  ON memory_nodes (session_key);

CREATE INDEX IF NOT EXISTS idx_turns_session_id
  ON turns (session_key, id);

CREATE INDEX IF NOT EXISTS idx_judge_events_session_id
  ON judge_events (session_key, id);

CREATE TABLE IF NOT EXISTS outbound_calls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_key TEXT NOT NULL,
  identity TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('browser', 'pstn')),
  target TEXT,
  provider_sid TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_outbound_calls_session
  ON outbound_calls (session_key, created_at);

CREATE INDEX IF NOT EXISTS idx_outbound_calls_created
  ON outbound_calls (created_at);
`;

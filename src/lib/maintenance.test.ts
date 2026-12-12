import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./db";
import {
  checkpoint,
  databaseStats,
  integrityCheck,
  purgeExpiredData,
  retentionCutoffIso,
} from "./maintenance";

const NOW = new Date("2026-01-15T12:00:00.000Z");
const OLD = "2025-11-01T00:00:00.000Z";
const MID = "2026-01-05T12:00:00.000Z";
const RECENT = "2026-01-14T12:00:00.000Z";

let db: Database.Database;

beforeEach(() => {
  db = openDatabase(":memory:");
  seed();
});

afterEach(() => {
  db.close();
});

function insertSession(sessionKey: string): void {
  db.prepare(
    `INSERT INTO sessions
       (session_key, chapter, trust, caller_name, ending_branch,
        active_config_json, flags_json, created_at, updated_at)
     VALUES (?, 1, 10, NULL, NULL, '{}', '{}', ?, ?)`,
  ).run(sessionKey, OLD, RECENT);
}

function insertTurn(sessionKey: string, text: string, createdAt: string): void {
  db.prepare(
    `INSERT INTO turns
       (session_key, chapter, role, text, ttft_ms, tts_first_byte_ms,
        total_turn_ms, created_at)
     VALUES (?, 1, 'caller', ?, NULL, NULL, NULL, ?)`,
  ).run(sessionKey, text, createdAt);
}

function insertEvent(sessionKey: string, type: string, createdAt: string): void {
  db.prepare(
    `INSERT INTO judge_events (session_key, type, detail, created_at)
     VALUES (?, ?, 'test', ?)`,
  ).run(sessionKey, type, createdAt);
}

function insertNode(sessionKey: string, summary: string, createdAt: string): void {
  db.prepare(
    `INSERT INTO memory_nodes
       (session_key, kind, summary, verbatim, chapter, confidence, created_at)
     VALUES (?, 'person', ?, ?, 1, 0.9, ?)`,
  ).run(sessionKey, summary, `"${summary}"`, createdAt);
}

function seed(): void {
  insertSession("client:web_old1");
  insertSession("client:web_recent1");

  insertTurn("client:web_old1", "old caller turn", OLD);
  insertTurn("client:web_old1", "old mira turn", OLD);
  insertTurn("client:web_old1", "mid caller turn", MID);
  insertTurn("client:web_recent1", "recent caller turn", RECENT);

  insertEvent("client:web_old1", "trust_updated", OLD);
  insertEvent("client:web_old1", "gate_passed", MID);
  insertEvent("client:web_recent1", "chapter_advanced", RECENT);

  insertNode("client:web_old1", "her father's kitchen", OLD);
  insertNode("client:web_recent1", "the cannery horn", RECENT);

  db.prepare(
    `INSERT INTO outbound_calls
       (session_key, identity, kind, target, provider_sid, created_at)
     VALUES ('client:web_recent1', 'web_recent1', 'browser', NULL, NULL, ?)`,
  ).run(RECENT);
}

function count(table: string): number {
  const row = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as {
    count: number;
  };
  return row.count;
}

describe("retentionCutoffIso", () => {
  it("subtracts the retention window from the supplied clock", () => {
    expect(retentionCutoffIso(NOW)).toBe("2025-12-16T12:00:00.000Z");
    expect(retentionCutoffIso(NOW, 7)).toBe("2026-01-08T12:00:00.000Z");
  });

  it("falls back to 30 days for a non-positive or invalid window", () => {
    expect(retentionCutoffIso(NOW, 0)).toBe(retentionCutoffIso(NOW, 30));
    expect(retentionCutoffIso(NOW, -5)).toBe(retentionCutoffIso(NOW, 30));
    expect(retentionCutoffIso(NOW, Number.NaN)).toBe(retentionCutoffIso(NOW, 30));
  });
});

describe("purgeExpiredData", () => {
  it("deletes expired turns and events, keeps recent rows and every node", () => {
    const result = purgeExpiredData(db, { now: NOW });

    expect(result).toEqual({
      turns: 2,
      events: 1,
      memoryNodes: 0,
      cutoffIso: "2025-12-16T12:00:00.000Z",
    });

    expect(count("turns")).toBe(2);
    expect(count("judge_events")).toBe(2);
    expect(count("memory_nodes")).toBe(2);
    expect(count("sessions")).toBe(2);

    const remaining = db
      .prepare("SELECT text FROM turns ORDER BY id ASC")
      .all() as Array<{ text: string }>;
    expect(remaining.map((row) => row.text)).toEqual([
      "mid caller turn",
      "recent caller turn",
    ]);
  });

  it("honors a shorter window", () => {
    const result = purgeExpiredData(db, { now: NOW, days: 7 });

    expect(result.cutoffIso).toBe("2026-01-08T12:00:00.000Z");
    expect(result.turns).toBe(3);
    expect(result.events).toBe(2);
    expect(result.memoryNodes).toBe(0);
    expect(count("turns")).toBe(1);
    expect(count("judge_events")).toBe(1);
  });

  it("deletes expired nodes only when keepMemoryNodes is false", () => {
    const result = purgeExpiredData(db, { now: NOW, keepMemoryNodes: false });

    expect(result).toEqual({
      turns: 2,
      events: 1,
      memoryNodes: 1,
      cutoffIso: "2025-12-16T12:00:00.000Z",
    });
    expect(count("memory_nodes")).toBe(1);
    expect(count("sessions")).toBe(2);

    const kept = db
      .prepare("SELECT summary FROM memory_nodes")
      .get() as { summary: string };
    expect(kept.summary).toBe("the cannery horn");
  });

  it("is idempotent within the same clock", () => {
    purgeExpiredData(db, { now: NOW });
    const second = purgeExpiredData(db, { now: NOW });

    expect(second.turns).toBe(0);
    expect(second.events).toBe(0);
    expect(second.memoryNodes).toBe(0);
  });

  it("never deletes sessions, only their transcripts", () => {
    const farFuture = new Date("2030-01-01T00:00:00.000Z");
    purgeExpiredData(db, { now: farFuture });
    expect(count("sessions")).toBe(2);
    expect(count("turns")).toBe(0);
    expect(count("judge_events")).toBe(0);
  });
});

describe("databaseStats", () => {
  it("counts every table and reports null bytes for an in-memory database", () => {
    expect(databaseStats(db)).toEqual({
      sessions: 2,
      turns: 4,
      nodes: 2,
      events: 3,
      outboundCalls: 1,
      bytes: null,
    });
  });

  it("reflects the rows left after a purge", () => {
    purgeExpiredData(db, { now: NOW, keepMemoryNodes: false });
    expect(databaseStats(db)).toMatchObject({
      sessions: 2,
      turns: 2,
      nodes: 1,
      events: 2,
      outboundCalls: 1,
    });
  });
});

describe("integrityCheck", () => {
  it("returns ok for a healthy database", () => {
    expect(integrityCheck(db)).toEqual({ ok: true, result: "ok" });
  });
});

describe("checkpoint", () => {
  it("does not throw on an in-memory database", () => {
    expect(() => checkpoint(db)).not.toThrow();
  });
});

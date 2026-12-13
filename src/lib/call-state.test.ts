import Database from "better-sqlite3";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  __setDbForTests,
  clearCallState,
  getCallState,
  getOrCreateSession,
  getSession,
  openDatabase,
  resetSession,
  seedChapter,
  setCallState,
  touchCallState,
} from "./db";

const KEY = "client:web_callstate";
const START = "2026-01-01T00:00:00.000Z";

let db: Database.Database;

beforeEach(() => {
  db = openDatabase(":memory:");
  __setDbForTests(db);
  getOrCreateSession(KEY);
});

afterEach(() => {
  __setDbForTests(null);
});

afterAll(() => {
  __setDbForTests(null);
});

describe("setCallState", () => {
  it("creates an active row with the supplied start time", () => {
    setCallState(KEY, true, "setup", START);

    expect(getCallState(KEY)).toMatchObject({
      sessionKey: KEY,
      active: true,
      startedAt: START,
      lastEvent: "setup",
    });
  });

  it("accepts a new start time when a call becomes active again", () => {
    setCallState(KEY, true, "setup", START);
    setCallState(KEY, true, "setup", "2026-01-01T00:05:00.000Z");

    expect(getCallState(KEY)?.startedAt).toBe("2026-01-01T00:05:00.000Z");
  });

  it("freezes the start time and clears active on close", () => {
    setCallState(KEY, true, "setup", START);
    setCallState(KEY, false, "closed");

    expect(getCallState(KEY)).toMatchObject({
      active: false,
      startedAt: START,
      lastEvent: "closed",
    });
  });

  it("stores lastEvent and updatedAt on every write", () => {
    setCallState(KEY, true, "setup", START);
    const before = getCallState(KEY);

    setCallState(KEY, true, "reply", null);
    const after = getCallState(KEY);

    expect(after?.lastEvent).toBe("reply");
    expect(after?.startedAt).toBe(before?.startedAt);
    expect(typeof after?.updatedAt).toBe("string");
    expect(after?.updatedAt.length).toBeGreaterThan(0);
  });
});

describe("touchCallState", () => {
  it("updates lastEvent, keeps the start and does not deactivate", () => {
    setCallState(KEY, true, "setup", START);
    touchCallState(KEY, "prompt");

    expect(getCallState(KEY)).toMatchObject({
      active: true,
      startedAt: START,
      lastEvent: "prompt",
    });
  });

  it("does not reactivate a row that was closed", () => {
    setCallState(KEY, true, "setup", START);
    setCallState(KEY, false, "closed");
    touchCallState(KEY, "silence_nudge");

    const state = getCallState(KEY);
    expect(state?.active).toBe(false);
    expect(state?.startedAt).toBe(START);
    expect(state?.lastEvent).toBe("silence_nudge");
  });

  it("creates an active row when none exists", () => {
    touchCallState(KEY, "prompt");

    expect(getCallState(KEY)).toMatchObject({
      active: true,
      lastEvent: "prompt",
    });
    expect(getCallState(KEY)?.startedAt).toBeTruthy();
  });
});

describe("clearCallState", () => {
  it("deletes the row for that session", () => {
    setCallState(KEY, true, "setup", START);
    clearCallState(KEY);

    expect(getCallState(KEY)).toBeNull();
  });

  it("is a no-op when no row exists", () => {
    expect(() => clearCallState("client:web_missing")).not.toThrow();
    expect(getCallState("client:web_missing")).toBeNull();
  });
});

describe("getCallState", () => {
  it("returns null for an unknown session", () => {
    expect(getCallState("client:web_unknown")).toBeNull();
  });
});

describe("session lifecycle integration", () => {
  it("resetSession deletes call_state and preserves the session row", () => {
    setCallState(KEY, true, "setup", START);

    resetSession(KEY);

    expect(getCallState(KEY)).toBeNull();
    expect(getSession(KEY)).toMatchObject({ sessionKey: KEY, chapter: 1, trust: 10 });
  });

  it("seedChapter deletes call_state", () => {
    setCallState(KEY, true, "setup", START);

    seedChapter(KEY, 2);

    expect(getCallState(KEY)).toBeNull();
    expect(getSession(KEY)?.chapter).toBe(2);
  });
});

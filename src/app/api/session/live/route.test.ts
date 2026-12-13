import type Database from "better-sqlite3";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  __setDbForTests,
  addMemoryNode,
  addTurn,
  getOrCreateSession,
  getSession,
  openDatabase,
  recordEvent,
  setCallState,
} from "../../../../lib/db";
import {
  SESSION_COOKIE_NAME,
  signSessionCookie,
} from "../../../../lib/session-cookie";
import { GET } from "./route";

interface LiveBody {
  session: {
    sessionKey: string;
    chapter: number;
    trust: number;
  };
  nodes: Array<{ id: number; summary: string }>;
  turns: Array<{ role: string; text: string }>;
  events: Array<{ type: string; detail: string }>;
  callState: { active: boolean; startedAt: string | null } | null;
  runtime?: {
    llmMode: string;
    ttsProvider: string;
    twilioConfigured: boolean;
  };
  error?: string;
}

let db: Database.Database;
let tempDir = "";
let originalDatabasePath: string | undefined;
let originalCookieSecret: string | undefined;

const TEST_COOKIE_SECRET = "test-live-cookie-secret";

beforeAll(() => {
  tempDir = mkdtempSync(join(tmpdir(), "off-by-one-live-"));
  originalDatabasePath = process.env.DATABASE_PATH;
  originalCookieSecret = process.env.SESSION_COOKIE_SECRET;
  process.env.DATABASE_PATH = join(tempDir, "test.db");
  process.env.SESSION_COOKIE_SECRET = TEST_COOKIE_SECRET;

  db = openDatabase(":memory:");
  __setDbForTests(db);
});

afterAll(() => {
  __setDbForTests(null);
  if (originalDatabasePath === undefined) {
    delete process.env.DATABASE_PATH;
  } else {
    process.env.DATABASE_PATH = originalDatabasePath;
  }
  if (originalCookieSecret === undefined) {
    delete process.env.SESSION_COOKIE_SECRET;
  } else {
    process.env.SESSION_COOKIE_SECRET = originalCookieSecret;
  }
  rmSync(tempDir, { recursive: true, force: true });
});

function request(key: string | null): Promise<Response> {
  const suffix = key === null ? "" : `?key=${encodeURIComponent(key)}`;
  const headers: Record<string, string> = {};
  if (key !== null) {
    headers.cookie = `${SESSION_COOKIE_NAME}=${signSessionCookie(
      key,
      TEST_COOKIE_SECRET,
    )}`;
  }
  return GET(
    new Request(`http://localhost/api/session/live${suffix}`, { headers }),
  );
}

describe("GET /api/session/live", () => {
  it("returns the session snapshot for a known key", async () => {
    const key = "client:web_live1";
    getOrCreateSession(key);
    addTurn({ sessionKey: key, chapter: 1, role: "caller", text: "Hello?" });
    addTurn({ sessionKey: key, chapter: 1, role: "mira", text: "Who is this?" });
    addMemoryNode({
      sessionKey: key,
      kind: "place",
      summary: "The cannery horn goes off at midnight.",
      verbatim: "The horn goes off at midnight.",
      chapter: 1,
      confidence: 0.8,
    });
    recordEvent(key, "barge_in", "caller interrupted");
    const startedAt = new Date(Date.now() - 3_000).toISOString();
    setCallState(key, true, "setup", startedAt);

    const response = await request(key);
    const body = (await response.json()) as LiveBody;

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.session.sessionKey).toBe(key);
    expect(body.session.chapter).toBe(1);
    expect(body.session.trust).toBe(10);
    expect(body.turns).toHaveLength(2);
    expect(body.turns[0]?.text).toBe("Hello?");
    expect(body.turns[1]?.text).toBe("Who is this?");
    expect(body.nodes).toHaveLength(1);
    expect(body.nodes[0]?.summary).toBe(
      "The cannery horn goes off at midnight.",
    );
    expect(body.events.some((event) => event.type === "barge_in")).toBe(true);
    expect(body.callState?.active).toBe(true);
    expect(body.callState?.startedAt).toBe(startedAt);
    expect(body.runtime?.twilioConfigured).toBeTypeOf("boolean");
  });

  it("returns 404 for an unknown key without creating a session", async () => {
    const key = "client:web_live_missing";

    const response = await request(key);
    const body = (await response.json()) as LiveBody;

    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.error).toBe("Session not found.");
    expect(getSession(key)).toBeNull();
  });

  it("returns 400 for a missing, blank or oversized key", async () => {
    expect((await request(null)).status).toBe(400);
    expect((await request("   ")).status).toBe(400);
    expect((await request("a".repeat(201))).status).toBe(400);
  });
});

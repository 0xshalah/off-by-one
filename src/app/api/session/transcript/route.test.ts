import type Database from "better-sqlite3";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  __setDbForTests,
  addTurn,
  getOrCreateSession,
  openDatabase,
  saveSession,
} from "../../../../lib/db";
import { GET } from "./route";

let db: Database.Database;
let tempDir = "";
let originalDatabasePath: string | undefined;

beforeAll(() => {
  tempDir = mkdtempSync(join(tmpdir(), "off-by-one-transcript-"));
  originalDatabasePath = process.env.DATABASE_PATH;
  process.env.DATABASE_PATH = join(tempDir, "test.db");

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
  rmSync(tempDir, { recursive: true, force: true });
});

describe("GET /api/session/transcript", () => {
  it("returns a full plain text transcript in chronological order", async () => {
    const key = "client:web_transcript1";
    getOrCreateSession(key);
    addTurn({ sessionKey: key, chapter: 1, role: "caller", text: "Hello?" });
    addTurn({ sessionKey: key, chapter: 1, role: "mira", text: "Who is this?" });
    addTurn({ sessionKey: key, chapter: 1, role: "caller", text: "Sorry, wrong number." });

    const response = await GET(
      new Request(
        `http://localhost/api/session/transcript?key=${encodeURIComponent(key)}`,
      ),
    );
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="off-by-one-transcript-client-web-transcript1.txt"',
    );

    expect(body.startsWith("Off by One - Session Transcript\n")).toBe(true);
    expect(body).toContain(`Session: ${key}`);
    expect(body).toContain("Chapter: 1 - Suspicion");
    expect(body).toContain("Trust: 10/100");
    expect(body).toContain("Ending: pending");
    expect(body).toContain(
      "Disclosure: AI voice experience. Live transcript enabled. No audio is stored.",
    );
    expect(body).toMatch(/\[\d{4}-\d{2}-\d{2}T[^\]]+\] Caller: Hello\?/);
    expect(body).toMatch(/\[\d{4}-\d{2}-\d{2}T[^\]]+\] Mira: Who is this\?/);

    const callerAt = body.indexOf("Caller: Hello?");
    const miraAt = body.indexOf("Mira: Who is this?");
    const callerAgainAt = body.indexOf("Caller: Sorry, wrong number.");
    expect(callerAt).toBeGreaterThan(-1);
    expect(miraAt).toBeGreaterThan(callerAt);
    expect(callerAgainAt).toBeGreaterThan(miraAt);
  });

  it("reports the chapter, trust and ending from the session row", async () => {
    const key = "client:web_transcript2";
    const session = getOrCreateSession(key);
    saveSession({
      ...session,
      chapter: 5,
      trust: 77,
      endingBranch: "high_trust",
    });

    const response = await GET(
      new Request(
        `http://localhost/api/session/transcript?key=${encodeURIComponent(key)}`,
      ),
    );
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(body).toContain("Chapter: 5 - Resolution");
    expect(body).toContain("Trust: 77/100");
    expect(body).toContain("Ending: high_trust");
  });

  it("returns 404 for an unknown session key", async () => {
    const response = await GET(
      new Request(
        "http://localhost/api/session/transcript?key=client:web_missing",
      ),
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const payload = (await response.json()) as { error?: string };
    expect(payload.error).toBeTruthy();
  });

  it("returns 400 for a missing or oversized key", async () => {
    const missing = await GET(
      new Request("http://localhost/api/session/transcript"),
    );
    expect(missing.status).toBe(400);

    const oversized = await GET(
      new Request(
        `http://localhost/api/session/transcript?key=${"a".repeat(201)}`,
      ),
    );
    expect(oversized.status).toBe(400);
  });
});

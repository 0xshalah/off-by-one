/**
 * Integration tests for the HTTP route handlers.
 *
 * The handlers are imported directly and invoked with a standard Request, so
 * no Next.js server, no network and no provider credentials are involved.
 * Every test file uses a unique temporary SQLite database, deleted on exit.
 */

import { randomUUID } from "node:crypto";
import { existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

type ResetRoute = typeof import("@/app/api/session/reset/route");
type SimulateRoute = typeof import("@/app/api/simulate/turn/route");
type SeedRoute = typeof import("@/app/api/judge/seed/route");
type JudgeSessionRoute = typeof import("@/app/api/judge/session/route");
type VoiceRoute = typeof import("@/app/twiml/voice/route");
type AfterRoute = typeof import("@/app/twiml/after/route");

interface SessionDto {
  sessionKey: string;
  chapter: number;
  trust: number;
  callerName: string | null;
  activeConfig: {
    interruptSensitivity: string;
    ttsProvider: string;
  };
  flags: {
    factCount: number;
    opinionCaptured: boolean;
    calmed: boolean;
    escalated: boolean;
    endingDelivered: boolean;
  };
}

interface NodeDto {
  kind: string;
  summary: string;
  confidence: number;
}

interface GateDto {
  id: string;
  status: string;
}

interface LatencyDto {
  p50: number;
  p95: number;
  count: number;
  window: number;
}

interface ResetBody {
  ok: boolean;
  session: SessionDto;
}

interface SimulateBody {
  reply: string;
  session: SessionDto;
  nodes: NodeDto[];
  gates: GateDto[];
  ending: unknown;
}

interface JudgeBody {
  session: SessionDto;
  nodes: NodeDto[];
  turns: unknown[];
  gates: GateDto[];
  events: unknown[];
  latency: LatencyDto;
  judgeMode: boolean;
}

let originalDatabasePath: string | undefined;
let originalMetricsPath: string | undefined;
let originalSimulationMode: string | undefined;
let originalGeminiKey: string | undefined;
let originalOpenaiKey: string | undefined;
let databasePath = "";
let metricsPath = "";

let resetRoute: ResetRoute;
let simulateRoute: SimulateRoute;
let seedRoute: SeedRoute;
let judgeSessionRoute: JudgeSessionRoute;
let voiceRoute: VoiceRoute;
let afterRoute: AfterRoute;

const runId = randomUUID().slice(0, 8);
const keyPrefix = `client:web_itest_api_${runId}`;

function keyFor(name: string): string {
  return `${keyPrefix}_${name}`;
}

function postJson(path: string, body: unknown): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function getRequest(path: string): Request {
  return new Request(`http://localhost${path}`, { method: "GET" });
}

async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

/**
 * Tiny well-formedness check: walks every tag, pushes openers and pops on
 * closers, and ignores XML declarations and self-closing tags. It is not a
 * full XML parser, but it catches the unbalanced-tag class of bug the TwiML
 * route can actually produce.
 */
function unbalancedTag(xml: string): string | null {
  const tags = xml.match(/<\/?[A-Za-z][^>]*>/g) ?? [];
  const stack: string[] = [];
  for (const tag of tags) {
    if (tag.startsWith("</")) {
      const name = tag.slice(2, -1).trim();
      const open = stack.pop();
      if (open !== name) return `expected closing ${open ?? "(none)"} but found ${tag}`;
    } else if (tag.endsWith("/>")) {
      continue;
    } else {
      const name = tag.slice(1, -1).trim().split(/\s+/)[0];
      stack.push(name);
    }
  }
  return stack.length === 0 ? null : `unclosed tags: ${stack.join(", ")}`;
}

beforeAll(async () => {
  originalDatabasePath = process.env.DATABASE_PATH;
  originalMetricsPath = process.env.METRICS_PATH;
  originalSimulationMode = process.env.SIMULATION_MODE;
  originalGeminiKey = process.env.GEMINI_API_KEY;
  originalOpenaiKey = process.env.OPENAI_API_KEY;

  const unique = randomUUID();
  databasePath = join(tmpdir(), `off-by-one-api-${unique}.db`);
  metricsPath = join(tmpdir(), `off-by-one-api-${unique}.jsonl`);

  process.env.DATABASE_PATH = databasePath;
  process.env.METRICS_PATH = metricsPath;
  process.env.SIMULATION_MODE = "1";
  // Empty keys force the deterministic mock LLM and the heuristic extraction
  // fallback, so these tests never touch a real provider.
  process.env.GEMINI_API_KEY = "";
  process.env.OPENAI_API_KEY = "";

  // Import after the environment is set: src/lib/db.ts resolves the database
  // path lazily but the route modules capture the config helpers at import.
  resetRoute = await import("@/app/api/session/reset/route");
  simulateRoute = await import("@/app/api/simulate/turn/route");
  seedRoute = await import("@/app/api/judge/seed/route");
  judgeSessionRoute = await import("@/app/api/judge/session/route");
  voiceRoute = await import("@/app/twiml/voice/route");
  afterRoute = await import("@/app/twiml/after/route");
});

afterAll(async () => {
  // Move the singleton onto an in-memory database so the temp file handle is
  // released before cleanup. Windows refuses to delete an open SQLite file.
  process.env.DATABASE_PATH = ":memory:";
  const dbModule = await import("@/lib/db");
  dbModule.getDb();

  const removable = [
    databasePath,
    `${databasePath}-wal`,
    `${databasePath}-shm`,
    metricsPath,
  ];
  for (const target of removable) {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      if (!existsSync(target)) break;
      try {
        rmSync(target, { force: true });
      } catch {
        // the handle may still be closing; retry briefly
      }
      if (!existsSync(target)) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  restoreEnv("DATABASE_PATH", originalDatabasePath);
  restoreEnv("METRICS_PATH", originalMetricsPath);
  restoreEnv("SIMULATION_MODE", originalSimulationMode);
  restoreEnv("GEMINI_API_KEY", originalGeminiKey);
  restoreEnv("OPENAI_API_KEY", originalOpenaiKey);
});

function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}

describe("POST /api/session/reset", () => {
  it("creates a fresh chapter 1 session with trust 10", async () => {
    const response = await resetRoute.POST(
      postJson("/api/session/reset", { sessionKey: keyFor("reset") }),
    );

    expect(response.status).toBe(200);
    const body = await readJson<ResetBody>(response);
    expect(body.ok).toBe(true);
    expect(body.session.sessionKey).toBe(keyFor("reset"));
    expect(body.session.chapter).toBe(1);
    expect(body.session.trust).toBe(10);
    expect(body.session.callerName).toBeNull();
    expect(body.session.flags.factCount).toBe(0);
  });

  it("returns 400, not 500, for malformed JSON", async () => {
    const response = await resetRoute.POST(
      postJson("/api/session/reset", "{ this is not json"),
    );

    expect(response.status).toBe(400);
    const body = await readJson<{ error: string }>(response);
    expect(body.error).toBeTruthy();
  });
});

describe("POST /api/simulate/turn", () => {
  it("advances a named caller to chapter 2 and stores a person node", async () => {
    const sessionKey = keyFor("simulate_name");
    const response = await simulateRoute.POST(
      postJson("/api/simulate/turn", {
        sessionKey,
        text: "My name is Sam.",
      }),
    );

    expect(response.status).toBe(200);
    const body = await readJson<SimulateBody>(response);
    expect(typeof body.reply).toBe("string");
    expect(body.reply.length).toBeGreaterThan(0);
    expect(body.session.chapter).toBe(2);
    expect(body.session.callerName).toBe("Sam");
    expect(body.nodes.some((node) => node.kind === "person")).toBe(true);
    expect(
      body.nodes.some(
        (node) => node.kind === "person" && node.summary.toLowerCase().includes("sam"),
      ),
    ).toBe(true);
  });

  it("returns 400, not 500, for malformed JSON", async () => {
    const response = await simulateRoute.POST(
      postJson("/api/simulate/turn", "{ this is not json"),
    );

    expect(response.status).toBe(400);
    const body = await readJson<{ error: string }>(response);
    expect(body.error).toBeTruthy();
  });
});

describe("POST /api/judge/seed", () => {
  it("seeds chapter 5 high trust with facts and gates 1-4 passed", async () => {
    const response = await seedRoute.POST(
      postJson("/api/judge/seed", {
        sessionKey: keyFor("seed_high"),
        chapter: 5,
        variant: "high_trust",
      }),
    );

    expect(response.status).toBe(200);
    const body = await readJson<JudgeBody>(response);
    expect(body.session.chapter).toBe(5);
    expect(body.session.trust).toBeGreaterThanOrEqual(70);
    expect(body.session.flags.factCount).toBeGreaterThanOrEqual(3);
    expect(body.nodes.length).toBeGreaterThanOrEqual(3);
    expect(body.gates.slice(0, 4).map((gate) => gate.status)).toEqual([
      "passed",
      "passed",
      "passed",
      "passed",
    ]);
  });

  it("seeds chapter 4 default with high interrupt sensitivity", async () => {
    const response = await seedRoute.POST(
      postJson("/api/judge/seed", {
        sessionKey: keyFor("seed_ch4"),
        chapter: 4,
      }),
    );

    expect(response.status).toBe(200);
    const body = await readJson<JudgeBody>(response);
    expect(body.session.chapter).toBe(4);
    expect(body.session.activeConfig.interruptSensitivity).toBe("high");
  });
});

describe("GET /api/judge/session", () => {
  it("returns the full judge payload shape", async () => {
    const sessionKey = keyFor("judge_payload");
    const seeded = await seedRoute.POST(
      postJson("/api/judge/seed", {
        sessionKey,
        chapter: 3,
        variant: "default",
      }),
    );
    expect(seeded.status).toBe(200);

    const response = await judgeSessionRoute.GET(
      getRequest(`/api/judge/session?key=${encodeURIComponent(sessionKey)}`),
    );

    expect(response.status).toBe(200);
    const body = await readJson<JudgeBody>(response);
    expect(body.session.sessionKey).toBe(sessionKey);
    expect(Array.isArray(body.nodes)).toBe(true);
    expect(Array.isArray(body.turns)).toBe(true);
    expect(Array.isArray(body.gates)).toBe(true);
    expect(Array.isArray(body.events)).toBe(true);
    expect(body.latency).toBeTruthy();
    expect(typeof body.latency.count).toBe("number");
    expect(body.judgeMode).toBe(true);
  });
});

describe("POST /twiml/voice", () => {
  it("returns well-formed Conversation Relay TwiML with escaped ampersands", async () => {
    const sessionKey = keyFor("voice");
    const response = await voiceRoute.POST(
      new Request(
        `http://localhost/twiml/voice?session=${encodeURIComponent(sessionKey)}`,
        { method: "POST" },
      ),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/xml");

    const xml = await response.text();
    expect(xml).toContain("<ConversationRelay");
    expect(xml).toContain("interruptSensitivity");
    expect(xml).toContain("&amp;");
    // A raw ampersand between query parameters would be invalid XML.
    expect(/&(?!amp;|lt;|gt;|quot;|apos;)/.test(xml)).toBe(false);
    expect(unbalancedTag(xml)).toBeNull();
  });
});

describe("POST /twiml/after", () => {
  it("falls back to Google TTS", async () => {
    const sessionKey = keyFor("after");
    const response = await afterRoute.POST(
      new Request(
        `http://localhost/twiml/after?session=${encodeURIComponent(sessionKey)}`,
        { method: "POST" },
      ),
    );

    expect(response.status).toBe(200);
    const xml = await response.text();
    expect(xml).toContain('ttsProvider="Google"');
    expect(unbalancedTag(xml)).toBeNull();
  });
});

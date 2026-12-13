/**
 * Copy and data for the /docs system architecture page.
 *
 * Every entry here is grounded in the current repository. The page is static:
 * nothing in this file reads the database, a provider, or the environment.
 */

export interface DocsSection {
  id: string;
  index: string;
  label: string;
}

export const DOCS_SECTIONS = [
  { id: "topology", index: "01", label: "System topology" },
  { id: "twiml", index: "02", label: "TwiML pre-roll" },
  { id: "schema", index: "03", label: "SQLite schema" },
  { id: "failover", index: "04", label: "Provider failover" },
  { id: "budget", index: "05", label: "Context budget" },
  { id: "privacy", index: "06", label: "Privacy and retention" },
  { id: "gaps", index: "07", label: "Known gaps" },
] as const satisfies readonly DocsSection[];

export const DOCS_META = {
  eyebrow: "01 // ARCHITECTURE SPECIFICATION // PRD v2.3",
  headerLabel: "SYSTEM ARCHITECTURE // PRD v2.3",
  headlineLine1: "Deterministic state.",
  headlineLine2Prefix: "Documented ",
  headlineLine2Italic: "limits.",
  subheadline:
    "A static, code-grounded map of the Off by One runtime: the TwiML pre-roll, six SQLite WAL tables, provider fallback, a context budget enforced in characters, and the retention policy that still depends on a manual purge.",
} as const;

export interface HardSpec {
  label: string;
  value: string;
  note?: string;
}

export const HARD_SPECS: readonly HardSpec[] = [
  {
    label: "Prompt budget",
    value: "~1,800 TOK (approx)",
    note: "Enforced as 7,200 characters, not a token counter.",
  },
  {
    label: "Caller audio",
    value: "0 BYTES AUDIO",
    note: "Ringback is a static asset, not a recording.",
  },
  {
    label: "Text retention",
    value: "30 DAYS (turns/events, manual purge)",
    note: "TTL deletion only after the purge script runs.",
  },
  {
    label: "Keypad input",
    value: "DTMF: FALSE",
  },
  {
    label: "Series instrument",
    value: "ROTARY-04 / SERIES INSTRUMENT / NOT IN THE CALL PATH",
    note: "A printer's mark, not a character. Text only on this page.",
  },
] as const;

export interface RouteRow {
  method: string;
  path: string;
  description: string;
  note?: string;
}

export interface RouteGroup {
  label: string;
  rows: readonly RouteRow[];
}

export const ROUTE_GROUPS: readonly RouteGroup[] = [
  {
    label: "Pages",
    rows: [
      {
        method: "GET",
        path: "/",
        description: "Switchboard landing page.",
        note: "?judge=1 returns a 308 permanent redirect to /judge.",
      },
      {
        method: "GET",
        path: "/call",
        description: "Call stage for the browser voice UI.",
        note: "Accepts session, key, and mode query parameters; chapter is derived from the session.",
      },
      {
        method: "GET",
        path: "/judge",
        description: "Live Judge Dashboard.",
        note: "Its own metadata marks the route noindex.",
      },
      {
        method: "GET",
        path: "/ending",
        description: "Post-call ending dossier.",
        note: "Its own metadata marks the route noindex.",
      },
      {
        method: "GET",
        path: "/docs",
        description: "This architecture page.",
        note: "Static, server rendered, indexable.",
      },
      {
        method: "GET",
        path: "/about",
        description: "308 permanent redirect to /.",
      },
      {
        method: "GET",
        path: "/?judge=1",
        description: "308 permanent redirect to /judge.",
        note: "A session or key query value is carried through.",
      },
      {
        method: "GET",
        path: "/lab/*",
        description: "Internal UI experiments.",
        note: "Marked noindex. Not part of the product.",
      },
    ],
  },
  {
    label: "TwiML",
    rows: [
      {
        method: "POST + GET",
        path: "/twiml/voice",
        description:
          "Returns the disclosure Say, the ringback Play, and the Conversation Relay Connect.",
        note: "GET is accepted for Twilio console smoke tests. Cache-Control is no-store.",
      },
      {
        method: "POST + GET",
        path: "/twiml/after",
        description:
          "Returns a fallback Connect with ttsProvider Google and a Google Neural2 voice.",
        note: "The relay URL adds fallback=1.",
      },
    ],
  },
  {
    label: "API",
    rows: [
      {
        method: "GET",
        path: "/api/twilio/token?identity=web_<uuid>",
        description: "Mints a short-lived Twilio Voice access token for the browser leg.",
        note: "Returns 501 with simulation: true when Twilio is not configured.",
      },
      {
        method: "POST",
        path: "/api/session/reset",
        description:
          "Deletes the session's memory nodes, turns, judge events, and call state, then resets the session row.",
      },
      {
        method: "GET",
        path: "/api/session/transcript?key=<session>",
        description:
          "Returns the full plain text transcript as an attachment, ordered by time.",
        note: "Returns 404 for an unknown session.",
      },
      {
        method: "GET",
        path: "/api/judge/session?key=<session>",
        description:
          "Returns the session, memory nodes, last 40 turns, gates, last 30 events, latency snapshot, runtime flags, and call state.",
      },
      {
        method: "GET",
        path: "/api/session/live?key=<session>",
        description:
          "Read-only call snapshot: session, nodes, last 24 turns, last 24 events, call state, and runtime flags.",
        note: "Never creates a session. An unknown key returns 404.",
      },
      {
        method: "GET",
        path: "/api/session/summary?key=<session>",
        description:
          "Read-only case summary: session, all nodes, all turns, last 500 events, and call state.",
        note: "Never creates a session. An unknown key returns 404.",
      },
      {
        method: "GET",
        path: "/api/session/dossier?key=<session>",
        description:
          "Returns a JSON attachment with the ending view and epilogue voicemail.",
        note: "A developer artifact, not the advertised plain text transcript.",
      },
      {
        method: "GET",
        path: "/api/twilio/pstn",
        description:
          "Reports whether a PSTN number is configured, with its E.164 value and display form when it is.",
        note: "Never returns account credentials or JUDGE_PIN.",
      },
      {
        method: "POST",
        path: "/api/judge/seed",
        description:
          "Seeds chapter 1 through 5 with a default, high_trust, or low_trust variant.",
      },
      {
        method: "POST",
        path: "/api/judge/callback",
        description:
          "Places a browser or PSTN callback after PIN verification and persisted rate-limit checks.",
        note: 'Body: { sessionKey, mode?: "browser" | "pstn", to?: "+E164" }.',
      },
      {
        method: "POST",
        path: "/api/simulate/turn",
        description:
          "Runs one text turn through the streaming LLM, the memory extractor, the trust engine, and the gates.",
        note: "Writes turns with timing columns, nodes, and events to SQLite, and appends metrics.jsonl.",
      },
      {
        method: "GET",
        path: "/api/health",
        description:
          "Runs SELECT 1 against SQLite and reports whether RELAY_WS_URL is set.",
        note: "Returns 200 or 503. It does not probe relay liveness.",
      },
    ],
  },
] as const;

export const TEMPLATE_LABELS = [
  "PUBLIC_BASE_URL",
  "RELAY_WS_URL",
  "SESSION_KEY",
  "TTS_PROVIDER",
  "MIRA_VOICE_ID",
  "VOICE_TIER",
  "SESSION_INTERRUPT_SENSITIVITY",
  "CHAPTER_OPENING_LINE",
] as const;

export interface CodeSampleMeta {
  fileName: string;
  language: string;
}

export const TWIML_SAMPLE_META = {
  fileName: "twiml/voice.xml",
  language: "XML",
} as const satisfies CodeSampleMeta;

export const TWIML_TEMPLATE = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Matthew-Neural">Off by One. AI voice experience. Live transcript enabled; no audio is stored.</Say>
  <Play>PUBLIC_BASE_URL/audio/ringback-cc0.mp3</Play>
  <Connect action="PUBLIC_BASE_URL/twiml/after">
    <ConversationRelay
      dtmfDetection="false"
      hints="Off by One,Mira,Halvorsen,archivist,landline"
      interruptSensitivity="SESSION_INTERRUPT_SENSITIVITY"
      speechModel="nova-3-general"
      transcriptionProvider="Deepgram"
      ttsProvider="TTS_PROVIDER"
      url="RELAY_WS_URL?session=SESSION_KEY&amp;tier=VOICE_TIER"
      voice="MIRA_VOICE_ID"
      welcomeGreeting="CHAPTER_OPENING_LINE"
    />
  </Connect>
</Response>`;

export interface SchemaColumn {
  name: string;
  type: string;
}

export interface SchemaTable {
  name: string;
  role: string;
  columns: readonly SchemaColumn[];
  note: string;
}

export const SCHEMA_TABLES: readonly SchemaTable[] = [
  {
    name: "sessions",
    role: "One row per session key. Holds the live chapter, trust, caller name, branch, active config, and gate flags.",
    columns: [
      { name: "session_key", type: "TEXT PRIMARY KEY" },
      { name: "chapter", type: "INTEGER NOT NULL DEFAULT 1, CHECK 1..5" },
      { name: "trust", type: "INTEGER NOT NULL DEFAULT 10, CHECK 0..100" },
      { name: "caller_name", type: "TEXT" },
      { name: "ending_branch", type: "TEXT" },
      { name: "active_config_json", type: "TEXT NOT NULL DEFAULT '{}'" },
      { name: "flags_json", type: "TEXT NOT NULL DEFAULT '{}'" },
      { name: "created_at", type: "TEXT NOT NULL" },
      { name: "updated_at", type: "TEXT NOT NULL" },
    ],
    note: "flags_json stores factCount, opinionCaptured, calmed, escalated, and endingDelivered.",
  },
  {
    name: "memory_nodes",
    role: "The cross-call graph. Nodes are extracted after a turn and read back into the next prompt.",
    columns: [
      { name: "id", type: "INTEGER PRIMARY KEY AUTOINCREMENT" },
      { name: "session_key", type: "TEXT NOT NULL, FK sessions, ON DELETE CASCADE" },
      { name: "kind", type: "TEXT NOT NULL, CHECK person | place | promise | contradiction | object" },
      { name: "summary", type: "TEXT NOT NULL" },
      { name: "verbatim", type: "TEXT NOT NULL" },
      { name: "chapter", type: "INTEGER NOT NULL" },
      { name: "confidence", type: "REAL NOT NULL DEFAULT 0.8" },
      { name: "created_at", type: "TEXT NOT NULL" },
    ],
    note: "Retained by default. It is the table that makes calls 2 through 5 remember a caller.",
  },
  {
    name: "turns",
    role: "Transcript rows plus per-turn timing. This is the table the 30-day text policy names.",
    columns: [
      { name: "id", type: "INTEGER PRIMARY KEY AUTOINCREMENT" },
      { name: "session_key", type: "TEXT NOT NULL, FK sessions, ON DELETE CASCADE" },
      { name: "chapter", type: "INTEGER NOT NULL" },
      { name: "role", type: "TEXT NOT NULL, CHECK caller | mira" },
      { name: "text", type: "TEXT NOT NULL" },
      { name: "ttft_ms", type: "INTEGER" },
      { name: "tts_first_byte_ms", type: "INTEGER" },
      { name: "total_turn_ms", type: "INTEGER" },
      { name: "created_at", type: "TEXT NOT NULL" },
    ],
    note: "Indexed by (session_key, id). The purge uses created_at, which is not indexed.",
  },
  {
    name: "judge_events",
    role: "Operational event log for the dashboard and the trust and gate timeline.",
    columns: [
      { name: "id", type: "INTEGER PRIMARY KEY AUTOINCREMENT" },
      { name: "session_key", type: "TEXT NOT NULL, FK sessions, ON DELETE CASCADE" },
      { name: "type", type: "TEXT NOT NULL" },
      { name: "detail", type: "TEXT NOT NULL" },
      { name: "created_at", type: "TEXT NOT NULL" },
    ],
    note: "Purged with turns after 30 days when the purge script runs. It can quote a caller phrase.",
  },
  {
    name: "call_state",
    role: "One live row per session for the dashboard's active, ended, and sample labels.",
    columns: [
      { name: "session_key", type: "TEXT PRIMARY KEY, FK sessions, ON DELETE CASCADE" },
      { name: "active", type: "INTEGER NOT NULL DEFAULT 0" },
      { name: "started_at", type: "TEXT" },
      { name: "updated_at", type: "TEXT NOT NULL" },
      { name: "last_event", type: "TEXT" },
    ],
    note: "Reset deletes this row. The purge does not.",
  },
  {
    name: "outbound_calls",
    role: "Persistent rate-limit ledger for browser and PSTN callbacks.",
    columns: [
      { name: "id", type: "INTEGER PRIMARY KEY AUTOINCREMENT" },
      { name: "session_key", type: "TEXT NOT NULL, no foreign key" },
      { name: "identity", type: "TEXT NOT NULL" },
      { name: "kind", type: "TEXT NOT NULL, CHECK browser | pstn" },
      { name: "target", type: "TEXT" },
      { name: "provider_sid", type: "TEXT" },
      { name: "created_at", type: "TEXT NOT NULL" },
    ],
    note: "The daily cap counts every row. A reservation is deleted if Twilio rejects the call.",
  },
];

export type FailoverStatus = "IMPLEMENTED" | "UNVERIFIED LIVE" | "MANUAL";

export interface FailoverRow {
  layer: string;
  primary: string;
  fallback: string;
  trigger: string;
  status: readonly FailoverStatus[];
}

export const FAILOVER_ROWS: readonly FailoverRow[] = [
  {
    layer: "LLM primary",
    primary: "Gemini 2.5 Flash",
    fallback: "GPT-4o-mini",
    trigger: "No first token within 2,000 ms, an HTTP error, or an empty stream",
    status: ["IMPLEMENTED", "UNVERIFIED LIVE"],
  },
  {
    layer: "LLM last resort",
    primary: "GPT-4o-mini",
    fallback: "Deterministic mock line",
    trigger: "No OpenAI key, a provider error, or an empty stream",
    status: ["IMPLEMENTED"],
  },
  {
    layer: "TTS primary",
    primary: "ElevenLabs (TTS_PROVIDER default)",
    fallback: "Google Neural2 via /twiml/after",
    trigger: "Connect action fires after a drop or a TTS failure",
    status: ["IMPLEMENTED", "UNVERIFIED LIVE"],
  },
  {
    layer: "TTS quota",
    primary: "Automatic quota failover",
    fallback: "Manual TTS_PROVIDER=Google plus restart",
    trigger: "Quota alert or spend threshold",
    status: ["MANUAL"],
  },
];

export interface RateLimitRow {
  scope: string;
  limit: string;
  note: string;
}

export const RATE_LIMIT_ROWS = [
  {
    scope: "Judge session callback",
    limit: "1 / 60 s",
    note: "Only when x-judge-pin matches JUDGE_PIN.",
  },
  {
    scope: "Public session callback",
    limit: "1 / hour",
    note: "When no PIN is verified.",
  },
  {
    scope: "PSTN target",
    limit: "1 / hour",
    note: "Per E.164 target.",
  },
  {
    scope: "All outbound callbacks",
    limit: "20 / day",
    note: "Browser and PSTN rows both count.",
  },
] as const satisfies readonly RateLimitRow[];

export interface BudgetSegment {
  segment: string;
  planning: string;
  detail: string;
}

export const BUDGET_SEGMENTS = [
  {
    segment: "System prompt and closing rules",
    planning: "~450 TOK",
    detail:
      "Mira's identity, voice direction, anti-break-character rules, and the closing rules block.",
  },
  {
    segment: "Chapter objective and gate",
    planning: "~150 TOK",
    detail:
      "The current chapter objective, hard gate text, caller-name state, and trust value.",
  },
  {
    segment: "Memory nodes",
    planning: "~400 TOK",
    detail:
      "Every surviving node, grouped person, place, promise, contradiction, then object.",
  },
  {
    segment: "Last 12 verbatim turns",
    planning: "~800 TOK",
    detail:
      "Oldest first. Each turn is flattened to 600 characters before it is appended.",
  },
] as const satisfies readonly BudgetSegment[];

export const BUDGET_TRIM_STEPS = [
  "Start with the last 12 turns and every memory node.",
  "While the assembled prompt is over 7,200 characters, drop the oldest turn until only 4 remain.",
  "Then drop the weakest non-person node, scored by kind weight, confidence, and chapter.",
  "If no non-person node remains, drop the remaining turns.",
  "As a final guard, slice at a newline near 80 percent of the cap.",
] as const;

export interface RetentionRow {
  table: string;
  behavior: string;
  purge: string;
}

export const RETENTION_ROWS = [
  {
    table: "turns",
    behavior: "30 days",
    purge: "TTL purge when it runs, or a session reset.",
  },
  {
    table: "judge_events",
    behavior: "30 days",
    purge: "TTL purge when it runs, or a session reset.",
  },
  {
    table: "memory_nodes",
    behavior: "Kept by default",
    purge: "Only with --include-memory-nodes, or a session reset.",
  },
  {
    table: "sessions",
    behavior: "Kept",
    purge: "Never deleted by the purge.",
  },
  {
    table: "outbound_calls",
    behavior: "Kept",
    purge: "Never deleted by the purge.",
  },
] as const satisfies readonly RetentionRow[];

export const PRIVACY_RULES = [
  "No caller audio is stored. The relay consumes Twilio Conversation Relay text events; there is no recording file, recording URL, or media bucket.",
  "The ringback at /audio/ringback-cc0.mp3 is a static CC0 asset in the repository, not a caller recording.",
  "turns and judge_events become eligible for TTL deletion after 30 days. TTL rows are removed only when scripts/purge-old-data.ts runs. A manual /api/session/reset deletes that session's rows immediately.",
  "The purge schedule is not configured or verified in this repository. The current procedure is a manual run after a backup.",
  "memory_nodes are retained by default so a five-call arc keeps its graph. A manual /api/session/reset deletes that session's nodes. A stricter purge run can pass --include-memory-nodes.",
  "sessions and outbound_calls are never deleted by the purge. metrics.jsonl stores latency samples and session keys, not transcript text.",
  "Backups are full database copies and contain the same text. Treat them as private.",
] as const;

export type GapStatus = "OPEN" | "BY DESIGN" | "NOTE";

export interface KnownGap {
  title: string;
  body: string;
  status: GapStatus;
}

export const KNOWN_GAPS = [
  {
    title: "Live providers are unverified here",
    body: "Twilio, Gemini, and ElevenLabs adapters are implemented in code. This page was assembled from source without a live end-to-end call against all three, so the live paths must still be exercised.",
    status: "OPEN",
  },
  {
    title: "The PSTN line is not live until a number is configured and verified",
    body: "A PSTN leg needs TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_API_KEY, TWILIO_API_SECRET, TWILIO_TWIML_APP_SID, and TWILIO_PHONE_NUMBER. Until they exist, the callback route returns 501 before it reserves a call.",
    status: "OPEN",
  },
  {
    title: "There is no five-call history table",
    body: "sessions is one row per session key. The chapter advances in place, and turns are the only per-conversation rows. Nothing in the schema stores one row per call.",
    status: "OPEN",
  },
  {
    title: "The 30-day purge is not scheduled",
    body: "The purge script exists, but the deployed cron, Fly schedule, or Windows task is not configured or verified. Until it runs, the 30-day TTL is a policy, not an observed deletion.",
    status: "OPEN",
  },
  {
    title: "Memory nodes survive the purge by default",
    body: "This is deliberate: deleting person and promise nodes would break calls 2 through 5. Use --include-memory-nodes when a stricter retention posture is required.",
    status: "BY DESIGN",
  },
  {
    title: "First-audio latency is not measured",
    body: "The dashboard percentiles are totalTurnMs. tts_first_byte_ms is recorded as 0 in the simulation path, so do not read the p50 or p95 as first audio. The PRD target is about 850 ms p50 and 1,500 ms p95 for first audio.",
    status: "OPEN",
  },
  {
    title: "There is no global 50 calls/day cap",
    body: "The code caps outbound callbacks at 20 per day across browser and PSTN. Older PRD and decision-log language about a 50 calls/day cap is not implemented in src/lib/rate-limit.ts.",
    status: "OPEN",
  },
  {
    title: "The topology diagram carries target labels",
    body: "The SVG includes design-target annotations, including a latency label and a token label. They are not live measurements. Sections 04 and 05 give the implemented fallback values and the enforced character cap.",
    status: "NOTE",
  },
] as const satisfies readonly KnownGap[];

export const FOOTER_CLAIMS = [
  "NO CALLER AUDIO STORED",
  "30-DAY TEXT POLICY WHEN PURGE RUNS",
  "MANUAL PURGE, SCHEDULE UNVERIFIED",
  "NODE.JS + TYPESCRIPT",
  "BETTER-SQLITE3 (WAL)",
  "MIT LICENSE",
] as const;

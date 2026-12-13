# Off by One: Build Architecture & Module Contracts (v0.1)

Status: authoritative for the initial spine sprint. Read this before editing code.

Product source of truth: `docs/PRD.md` (v2.3). If this document and the PRD disagree,
the PRD wins and this document is fixed.

## 1. Product decisions

- **D1 (superseded by D12). IA v2.3.** `/` is the Switchboard Editorial landing
  page, the public marketing entry. `/call` is the voice call experience and the
  product itself. `/judge` is the Live Judge Dashboard. `/about` permanently
  redirects to `/`; `/?judge=1` permanently redirects to `/judge`. `/lab/*` is
  `noindex` and not part of the product. `ExperienceHome` is retired from the
  public route.
- **D2 (superseded by D12). Judge mode is a dedicated workspace.** The dashboard
  lives at `/judge`; old `/?judge=1` links permanently redirect there.
- **D3. One content schema.** `src/content/offbyone-landing.en.json` is the only
  landing content file. The hero reads `theArc.chapters`; the duplicate
  `offbyone-hero.en.json` is retired.
- **D4. Canonical chapter pacing.** Calls 1-3 use `low` interrupt sensitivity,
  Call 4 uses `high`, Call 5 returns to `low` (PRD 6.3).
- **D5. Transcript export is text.** The Judge action is `Export Transcript (.txt)`,
  not JSON.
- **D6. Simulation first.** With no provider credentials the app must build, run,
  and demonstrate the full state machine locally. Real Twilio/Gemini/ElevenLabs
  adapters activate when their env vars exist.
- **D13. Dashboard data policy.** The dashboard polls `/api/judge/session` every
  2.5 seconds and reads `call_state`. With no live session it renders sample data
  behind a visible SAMPLE badge. Unmeasured metrics read "not measured".

## 2. Stack

- Next.js 15 App Router, React 19, TypeScript strict, Tailwind CSS 3.
- SQLite through `better-sqlite3` (WAL). Schema in `src/lib/schema.sql`.
- Twilio Conversation Relay over WebSocket in a standalone Node process
  (`src/server/relay.ts`, run with `tsx`).
- Twilio Voice JS SDK for the browser leg, token minted by
  `GET /api/twilio/token`.
- Gemini 2.5 Flash primary LLM, OpenAI `gpt-4o-mini` fallback, deterministic
  mock provider when unconfigured.
- Telemetry written to `metrics.jsonl` plus a rolling in-memory window.

## 3. Directory map and file ownership

```
src/
  app/
    layout.tsx                 app shell, fonts, metadata
    globals.css                Tailwind + design tokens + logo motion
    page.tsx                   Switchboard editorial landing
    about/page.tsx             permanent redirect to /
    call/page.tsx              browser voice experience
    judge/page.tsx             Live Judge Dashboard
    lab/                       internal design experiments, noindex
    twiml/voice/route.ts       POST /twiml/voice
    twiml/after/route.ts       POST /twiml/after
    api/session/reset/route.ts POST /api/session/reset
    api/twilio/token/route.ts  GET  /api/twilio/token
    api/judge/session/route.ts GET  /api/judge/session
    api/judge/seed/route.ts    POST /api/judge/seed
    api/judge/callback/route.ts POST /api/judge/callback
  components/                  landing ports + CallExperience + JudgePanel
    dashboard/                 /judge panels, transcript, graph, telemetry
    landing/switchboard/       Switchboard editorial landing
  content/                     canonical landing JSON
  lib/
    types.ts                   shared contracts (do not fork)
    config.ts                  env loading
    db.ts                      SQLite access
    schema.sql                 DDL
    state-machine.ts           chapters, gates, trust, endings
    telemetry.ts               p50/p95 window + JSONL
    dashboard-adapter.ts       payload -> dashboard view models + sample
  server/
    relay.ts                   WebSocket bridge
    llm.ts                     streaming LLM adapter
    extraction.ts              async memory sidecar
    prompts.ts                 Mira system prompts and scripts
```

## 4. Module contracts

### 4.1 `src/lib/config.ts`

```ts
export interface AppConfig { /* see implementation */ }
export function loadConfig(): AppConfig;
export function publicBaseUrl(): string;
export function relayWsUrl(): string;
export function isSimulationMode(): boolean;
export function isTwilioConfigured(): boolean;
export function isLlmConfigured(): boolean;
```

Never read `process.env` outside this module.

### 4.2 `src/lib/db.ts`

All functions are synchronous (better-sqlite3). Session records use camelCase.

```ts
export function getDb(): Database.Database;
export function getOrCreateSession(sessionKey: string): SessionRecord;
export function getSession(sessionKey: string): SessionRecord | null;
export function saveSession(session: SessionRecord): void;
export function addMemoryNode(input: MemoryNodeInput): MemoryNode;
export function listMemoryNodes(sessionKey: string, kinds?: MemoryKind[]): MemoryNode[];
export function countFacts(sessionKey: string): number;
export function addTurn(input: TurnInput): Turn;
export function listRecentTurns(sessionKey: string, limit?: number): Turn[];
export function recordEvent(sessionKey: string, type: string, detail: string): JudgeEvent;
export function listEvents(sessionKey: string, limit?: number): JudgeEvent[];
export function resetSession(sessionKey: string): void;
export function seedChapter(sessionKey: string, chapter: ChapterNumber, variant?: JudgeSeedVariant): SessionRecord;
export function listSessions(limit?: number): SessionRecord[];
```

`getOrCreateSession` seeds trust `10`, chapter `1`, default config from
`state-machine.ts`, zero flags.

### 4.3 `src/lib/state-machine.ts`

Pure functions only. No database access.

```ts
export const CHAPTER_CONFIG: Record<ChapterNumber, ActiveConfig>;
export function clampTrust(value: number): number;
export function applyTrustDelta(session: SessionRecord, delta: number): SessionRecord;
export function gatesFor(session: SessionRecord): GateStatus[];
export function nextChapter(session: SessionRecord): ChapterNumber;
export function advanceIfEligible(session: SessionRecord): { session: SessionRecord; advanced: boolean };
export function resolveEnding(trust: number, factCount: number): EndingBranch;
export function endingFor(branch: EndingBranch): EndingResult;
export const ENDING_ORDER: EndingBranch[];
export function judgePreset(chapter: ChapterNumber, variant: JudgeSeedVariant): {
  trust: number;
  flags: SessionFlags;
  nodes: Omit<MemoryNodeInput, "sessionKey">[];
};
```

Gate mapping:
1. `caller_name` -> `callerName != null`
2. `fact_count` -> `flags.factCount >= 1`
3. `opinion_captured` -> `flags.opinionCaptured`
4. `calmed_or_escalated` -> `flags.calmed || flags.escalated`
5. `ending_delivered` -> `flags.endingDelivered`

Endings: high `trust >= 70 && factCount >= 3`; low `trust < 40`;
middle otherwise.

### 4.4 `src/lib/telemetry.ts`

```ts
export function recordLatency(sample: LatencySample): void;
export function latencySnapshot(): LatencyStats;
export function readRecentSamples(limit?: number): LatencySample[];
```

Window is the last 200 samples per process. `recordLatency` also appends one JSON
line to `config.metricsPath`.

### 4.5 `src/server/prompts.ts`

```ts
export const SYSTEM_PROMPT: string;
export const CHAPTER_PROMPTS: Record<ChapterNumber, {
  objective: string;
  openingLine: string;
  systemAddendum: string;
}>;
export const STALL_LINES: Record<ChapterNumber, string[]>;
export const ENDING_SCRIPTS: Record<EndingBranch, string>;
export function openingLine(chapter: ChapterNumber): string;
export function buildSystemPrompt(args: {
  chapter: ChapterNumber;
  session: SessionRecord;
  nodes: MemoryNode[];
  recentTurns: Turn[];
}): string;
export function epilogueVoicemail(): string;
```

The prompt enforces: no assistant phrasing, no numbered options, in-character
technical recovery, three-push AI disclosure, 1,800-token context budget, and
the current chapter's hard gate.

### 4.6 `src/server/llm.ts`

```ts
export interface LlmMessage { role: "user" | "assistant"; content: string }
export interface StreamArgs {
  system: string;
  messages: LlmMessage[];
  signal?: AbortSignal;
  maxTokens?: number;
}
export async function* streamMiraReply(args: StreamArgs): AsyncGenerator<string>;
export async function completeJson<T>(args: {
  system: string;
  user: string;
  signal?: AbortSignal;
}): Promise<T>;
export function llmMode(): LlmProviderName;
```

`streamMiraReply` yields token-sized chunks. On primary failure it retries once
on the fallback provider. With no keys it yields a deterministic mock line.
`completeJson` returns parsed JSON and is used by the extraction sidecar.

### 4.7 `src/server/extraction.ts`

```ts
export interface ExtractionResult {
  nodes: Omit<MemoryNodeInput, "sessionKey">[];
  trustDelta: number;
  callerName: string | null;
  flags: Partial<Pick<SessionFlags, "opinionCaptured" | "calmed" | "escalated">>;
  rationale: string;
}
export async function extractTurn(args: {
  session: SessionRecord;
  callerText: string;
  miraText: string;
  chapter: ChapterNumber;
  signal?: AbortSignal;
}): Promise<ExtractionResult>;
```

Never throws: on failure it returns an empty result with `trustDelta: 0` so the
spoken path is never blocked. Trust delta is clamped to `[-15, 15]`.

### 4.8 `src/server/relay.ts`

Standalone WebSocket server. Protocol:

- Inbound `connected` -> log only.
- Inbound `setup` -> resolve session key from `customParameters.session`,
  `from`, or `sessionId`; call `getOrCreateSession`; send chapter opening line
  as a single `text` chunk with `last: true`.
- Inbound `prompt` -> abort any in-flight generation, call `streamMiraReply`,
  forward chunks as `{type:"text", token, last:false}`, then a final chunk with
  `last:true`. Persist the caller turn and Mira turn. Fire `extractTurn` without
  awaiting it; on completion apply nodes, trust and gates, record events, and
  broadcast judge updates.
- Inbound `interrupt` -> abort the current stream immediately.
- Inbound `error` -> log, send an in-character recovery line.
- Enforce the 6-minute call cap and the 8-second silence policy where the
  protocol exposes enough information.

### 4.9 HTTP routes

- `GET /`: renders the Switchboard editorial landing page.
- `GET /about`: issues a 308 permanent redirect to `/`.
- `GET /judge`: renders the Live Judge Dashboard; optional `?session=` or
  `?key=` selects a session.
- `GET /?judge=1`: issues a 308 permanent redirect to `/judge` and preserves
  `session`/`key` for old links.
- `/lab/*`: internal design experiments, `noindex`, excluded from the product.
- `POST /twiml/voice`: returns `text/xml` TwiML with operator pre-roll, CC0
  ringback `<Play>`, and `<ConversationRelay>` using the session's chapter
  config. Query `session` optional. Every `&` must be `&amp;`.
- `POST /twiml/after`: returns fallback `<Connect>` with `ttsProvider="Google"`.
- `GET /api/twilio/token`: mints a Voice grant for `client:web_<uuid>`.
  Returns `501` with a JSON explanation when Twilio is not configured.
- `POST /api/session/reset`: body `{ sessionKey }`, wipes the session and
  returns `{ ok: true, session }`.
- `GET /api/judge/session?key=...`: returns `JudgeSessionPayload` with
  `session`, `nodes`, `turns`, `gates`, `events`, `latency`, `judgeMode`,
  `runtime`, and `callState`.
- `POST /api/judge/seed`: body `{ sessionKey, chapter, variant }`.
- `POST /api/judge/callback`: body `{ sessionKey }`; places a Twilio call to
  `client:web_<uuid>`. Requires `JUDGE_PIN` header when configured.

All JSON routes validate input with `zod` and never leak secrets.

### 4.10 Dashboard module

- `src/components/dashboard/*` owns the `/judge` UI: transcript, memory graph,
  trust meter and gates, latency, projected Call 5 branch, and relay status.
  `JudgeDashboardPage` is the route entry point.
- `src/lib/dashboard-adapter.ts` maps `JudgeSessionPayload` (including
  `runtime` and `callState`) into dashboard view models and owns the labelled
  sample state used when no live session exists.
- `call_state` is one row per session: `session_key`, `active`, `started_at`,
  `updated_at`, and `last_event`. The relay updates it on call start and end.
- The page polls `/api/judge/session` every 2.5 seconds. On a missing or inactive
  session it renders sample data behind a visible SAMPLE badge; it does not
  present sample values as live.

## 5. Design system rules

- Obsidian `#111417`, paper `#EFECE6`, terracotta `#C85A32`, AA terracotta
  `#B24822`, hairline `#262C33`.
- Zero `rounded-full`; radii are `0px`, `2px`, `3px` only.
- One solid terracotta action above the fold.
- Use `<OffByOneLogo />`, not inline copies.
- Disclosure visible above the fold: `AI VOICE EXPERIENCE | LIVE TRANSCRIPT
  ENABLED | NO AUDIO STORED`.
- WCAG 2.2 AA: normal text >= 4.5:1. Use `#A6B0B9`, `#7C8792`, or
  `#E8845E` where terracotta text would fail.
- No em dashes or en dashes anywhere in source or content. ASCII hyphens only.
- Honor `prefers-reduced-motion`.

## 6. Environment

See `.env.example`. `SIMULATION_MODE=1` makes every provider optional.

## 7. Definition of done for this scaffold

- `npm install`, `npm run typecheck`, `npm test`, `npm run build` pass.
- `npm run dev` serves `/`, `/call`, and `/judge`; `/about` and `/?judge=1`
  return permanent redirects.
- With `SIMULATION_MODE=1`, `POST /twiml/voice` returns valid XML, reset and
  judge seed endpoints work, and the relay answers a scripted prompt.
- No secrets in the repo; `.env.example` documents every variable.

# Off by One: Build Architecture & Module Contracts (v0.1)

Status: authoritative for the initial spine sprint. Read this before editing code.

Product source of truth: `docs/PRD.md` (v2.3). If this document and the PRD disagree,
the PRD wins and this document is fixed.

## 1. Product decisions

- **D1 (superseded by D12). IA v2.3.** `/` is the Switchboard Editorial landing
  page, the public marketing entry. `/call` is the immersive call stage and the
  product itself. `/ending` is the post-Call-05 dossier. `/docs` is the static
  system architecture page. `/judge` is the Live Judge Dashboard. `/about`
  permanently redirects to `/`; `/?judge=1` permanently redirects to `/judge`.
  `/lab/*` is `noindex` and not part of the product. `ExperienceHome` is retired
  from the public route.
- **D2 (superseded by D12). Judge mode is a dedicated workspace.** The dashboard
  lives at `/judge`; old `/?judge=1` links permanently redirect there.
- **D3. One content schema.** `src/content/offbyone-landing.en.json` is the only
  landing content file. The hero reads `theArc.chapters`; the duplicate
  `offbyone-hero.en.json` is retired.
- **D4. Canonical chapter pacing.** Calls 1-3 use `low` interrupt sensitivity,
  Call 4 uses `high`, Call 5 returns to `low` (PRD 6.3).
- **D5. Transcript export is text.** The public product action is
  `Export Transcript (.txt)`, not JSON. The ending dossier and the Judge
  dashboard may also download labeled judge JSON artifacts; they are developer
  artifacts, not the advertised transcript export.
- **D6. Simulation first.** With no provider credentials the app must build, run,
  and demonstrate the full state machine locally. Real Twilio/Gemini/ElevenLabs
  adapters activate when their env vars exist.
- **D13. Dashboard data policy.** The dashboard polls `/api/judge/session` every
  2.5 seconds and reads `call_state`. With no live session it renders sample data
  behind a visible SAMPLE badge. Unmeasured metrics read "not measured".
- **D14. Core pages integration.** `/call` uses `useCallSession` and
  `CallStageView`, with a real Twilio Voice SDK controller and a text simulation
  fallback. `CallExperience` is retained for rollback. PSTN status comes from
  `/api/twilio/pstn`; no fake number or QR.
- **D15. Ending dossier read model.** A branch is delivered only when
  `endingBranch` and `endingDelivered` agree. Otherwise the dossier shows a
  projected or preview branch from `resolveEnding`, with evidence from real
  `memory_nodes` and no five-call history table.
- **D16. Signed session cookie and PSTN judge access.** `POST /api/session/bootstrap`
  issues an HMAC-SHA256 signed, HttpOnly `obo_session` cookie bound to
  `client:web_<uuid>`. Browser session reads and writes require it. PSTN E.164 keys
  return 403 unless a valid `obo_judge` cookie is present, set by
  `POST /api/judge/unlock` with `JUDGE_ACCESS_KEY` (fallback `JUDGE_PIN`) and
  cleared by `POST /api/judge/lock`. This is not a login wall.
- **D17. In-memory API rate limits.** `/api/twilio/token` 20/min,
  `/api/simulate/turn` 30/min, `/api/session/reset` 10/min, and
  `/api/judge/unlock` 5/min, keyed by IP and, when present, the signed session.
  Breaches return 429 with `Retry-After`. The limiter is per Next process, resets
  on restart, and is not shared with the relay.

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
    call/page.tsx              immersive call stage
    ending/page.tsx            post-Call-05 ending dossier
    docs/page.tsx              static system architecture
    judge/page.tsx             Live Judge Dashboard
    lab/                       internal design experiments, noindex
    twiml/voice/route.ts       POST /twiml/voice
    twiml/after/route.ts       POST /twiml/after
    api/session/reset/route.ts POST /api/session/reset
    api/session/live/route.ts  GET  /api/session/live
    api/session/summary/route.ts GET /api/session/summary
    api/session/dossier/route.ts GET /api/session/dossier
    api/session/bootstrap/route.ts POST /api/session/bootstrap
    api/twilio/token/route.ts  GET  /api/twilio/token
    api/twilio/pstn/route.ts   GET  /api/twilio/pstn
    api/judge/session/route.ts GET  /api/judge/session
    api/judge/seed/route.ts    POST /api/judge/seed
    api/judge/unlock/route.ts  POST /api/judge/unlock
    api/judge/lock/route.ts    POST /api/judge/lock
    api/judge/callback/route.ts POST /api/judge/callback
  components/                  landing, call, ending, pstn, docs, dashboard
    call/                      /call controller, stage, transcript
    ending/                    /ending dossier and copy
    pstn/                      #call-pstn modal and launcher
    docs/                      /docs static architecture view and copy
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
    dashboard-adapter.ts       payload -> dashboard view models
    session-key.ts             browser session key helpers
    session-cookie.ts          HMAC-signed obo_session cookie issue/verify
    auth-guard.ts              route guard for session and PSTN access
    api-rate-limit.ts          in-memory sliding-window limiter
    ending-view.ts             pure ending dossier mapper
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
- `GET /call`: renders the immersive call stage. Optional `?session=` or `?key=`
  selects a session; `?mode=pstn` opens the PSTN modal.
- `GET /ending`: renders the post-Call-05 dossier. Optional `?session=` or
  `?key=` selects a session.
- `GET /docs`: renders the static system architecture page. No database or
  provider access.
- `GET /judge`: renders the Live Judge Dashboard; optional `?session=` or
  `?key=` selects a session.
- `GET /?judge=1`: issues a 308 permanent redirect to `/judge` and preserves
  `session`/`key` for old links.
- `/lab/*`: internal design experiments, `noindex`, excluded from the product.
- `POST /twiml/voice`: returns `text/xml` TwiML with operator pre-roll, CC0
  ringback `<Play>`, and `<ConversationRelay>` using the session's chapter
  config. Query `session` optional. Every `&` must be `&amp;`.
- `POST /twiml/after`: returns fallback `<Connect>` with `ttsProvider="Google"`.
- `GET /api/twilio/token`: mints a Voice grant for `client:web_<uuid>`. Requires
  the `obo_session` cookie and is limited to 20/min. Returns `501` with a JSON
  explanation when Twilio is not configured.
- `GET /api/twilio/pstn`: reports `provisioned` with the E.164 number and display
  form, or `unprovisioned`. Never returns account credentials or `JUDGE_PIN`.
- `POST /api/session/bootstrap`: issues or refreshes the signed HttpOnly
  `obo_session` cookie bound to `client:web_<uuid>`. Public, no login.
- `POST /api/session/reset`: body `{ sessionKey }`, wipes the session and
  returns `{ ok: true, session }`. Requires the matching `obo_session` cookie and
  is limited to 10/min.
- `GET /api/session/live?key=...`: read-only call snapshot with session, nodes,
  last 24 turns, last 24 events, `callState`, and runtime flags. Never creates a
  session; an unknown key returns 404. Requires `obo_session`.
- `GET /api/session/summary?key=...`: read-only ending summary with session, all
  nodes, all turns, last 500 events, and `callState`. Never creates a session;
  an unknown key returns 404. Requires `obo_session`.
- `GET /api/session/transcript?key=...`: plain text export of every turn in
  chronological order. Requires `obo_session`; a PSTN key requires `obo_judge`.
- `GET /api/session/dossier?key=...`: JSON attachment with the ending view,
  session, nodes, turns, events, and `callState`. A judge and developer artifact.
  Requires `obo_session`.
- `GET /api/judge/session?key=...`: returns `JudgeSessionPayload` with
  `session`, `nodes`, `turns`, `gates`, `events`, `latency`, `judgeMode`,
  `runtime`, and `callState`. Requires `obo_session`; a PSTN key requires
  `obo_judge`.
- `POST /api/judge/seed`: body `{ sessionKey, chapter, variant }`. Requires the
  matching `obo_session` cookie.
- `POST /api/judge/unlock`: body `{ key }`. Validates `JUDGE_ACCESS_KEY`
  (fallback `JUDGE_PIN`) with `timingSafeEqual`, sets `obo_judge`, and is
  limited to 5/min.
- `POST /api/judge/lock`: clears `obo_judge`.
- `POST /api/judge/callback`: body `{ sessionKey }`; places a Twilio call to
  `client:web_<uuid>`. Requires `JUDGE_PIN` header when configured.

All JSON routes validate input with `zod` and never leak secrets. Guarded routes
return `401` for a missing or invalid session cookie, `403` for a key outside the
binding or a PSTN key without judge unlock, and `429` with `Retry-After` when a
sliding window is exceeded. See 4.16 and 4.17.

### 4.10 Dashboard module

- `src/components/dashboard/*` owns the `/judge` UI: transcript, memory graph,
  trust meter and gates, latency, projected Call 5 branch, and relay status.
  `JudgeDashboardPage` is the route entry point.
- `src/lib/dashboard-adapter.ts` maps `JudgeSessionPayload` (including
  `runtime` and `callState`) into dashboard view models.
- `src/components/dashboard/useLiveJudgeDashboard.ts` owns the poll, the
  live/sample mode, and the SAMPLE fallback from
  `src/content/dashboard-mock-state.json`.
- `call_state` is one row per session: `session_key`, `active`, `started_at`,
  `updated_at`, and `last_event`. The relay updates it on call start and end.
- The page polls `/api/judge/session` every 2.5 seconds. On a missing or inactive
  session it renders sample data behind a visible SAMPLE badge; it does not
  present sample values as live.
- The bottom rail exports a labeled JSON artifact for judges. The canonical text
  export remains `/api/session/transcript`, and the ending dossier offers the
  `.txt` download.

### 4.11 Call module and data flow

`src/components/call/*` owns `/call`.

- `CallPageClient.tsx` is the client entry. It passes `initialSessionKey` and
  `initialPstnOpen`.
- `useCallSession.ts` owns the Twilio Voice `Device`, the text simulation
  transport, and the `/api/session/live` poll.
- `CallStageView.tsx` renders the three-column stage. `TranscriptFeed.tsx`
  renders the `role="log"` transcript.
- `call-stage.types.ts` defines the view props. `call-stage.copy.ts` holds
  static labels.
- `CallExperience.tsx` is retained for rollback and is not rendered by `/call`.

Flow:

1. `/call` calls `POST /api/session/bootstrap` for its `client:web_<uuid>` key and
   receives the signed `obo_session` cookie. It then calls
   `/api/twilio/token?identity=web_<uuid>` with that cookie.
2. A configured Twilio environment returns a token; the controller creates a
   `Device` and registers it.
3. The relay accepts `setup` and `prompt`, persists turns, nodes, events, and
   `call_state` in SQLite.
4. While the call is active or the voice leg is registered, the page polls
   `/api/session/live` every 2 seconds and maps turns, nodes, call state, and
   runtime flags into the stage.
5. A `501` token response, a rejected token, or a failed register switches to
   the text simulation. Each simulated turn posts to `/api/simulate/turn` and
   then refreshes the same live snapshot.
6. The stage never reports `active` until the call is accepted or connected,
   and never reports `ended` until the call disconnects or the simulation line
   is closed.

`/api/session/live` is read-only. A key with no row returns 404; the call page
keeps its defaults until the first turn or relay setup creates the session.

### 4.12 Ending module and data flow

`src/components/ending/*` owns `/ending`.

- `EndingDossierView.tsx` loads `/api/session/summary`, calls
  `buildEndingView`, and renders the summary, evidence, epilogue, and actions.
- `ending.copy.ts` holds the labels, including `YOUR ENDING`, `PROJECTED`,
  `PREVIEW`, `NOT DELIVERED`, and the no-ending states.
- `src/lib/ending-view.ts` is a pure mapper. It never reads the database, clock,
  or environment.

Flow:

1. `/ending` resolves the session key from `?session=`, `?key=`, or
   localStorage. It does not create a key.
2. It calls `/api/session/summary` with the `obo_session` cookie, which is
   read-only and returns 404 for an unknown session. A PSTN key needs
   `obo_judge` and otherwise returns 403.
3. `buildEndingView` marks the branch delivered only when `endingBranch` and
   `endingDelivered` agree. Otherwise it projects from
   `resolveEnding(trust, factCount)` and labels the state `PROJECTED` or
   `PREVIEW`.
4. Evidence is the six highest-confidence `memory_nodes`. Call duration comes
   from `call_state.started_at` and `updated_at`; missing timestamps render
   `NOT MEASURED`.
5. `.txt` export uses `/api/session/transcript`. The labeled judge JSON dossier
   uses `/api/session/dossier`.
6. Reset sends a JSON body with the session key to `/api/session/reset` and
   returns to Call 01.

There is no five-call history table. `sessions` is one row per session key, and
`turns` is the only per-conversation row set.

### 4.13 PSTN status modal

`src/components/pstn/*` owns the phone path.

- `PstnLauncher.tsx` renders the `Call by Phone` control and listens for the
  `obo:open-pstn` window event.
- `PstnDialInModal.tsx` renders through a portal, fetches `/api/twilio/pstn`
  when it opens, traps focus, closes on Escape, restores focus and body scroll,
  and remains scrollable on mobile.
- The modal shows `PSTN NUMBER CONFIGURED` with the number and display form when
  the environment has a valid number, or `PSTN LINE NOT PROVISIONED YET` with no
  number and no QR code. The configured state means config and env are present,
  not that the line was verified live.
- `/api/twilio/pstn` returns only
  `{ status: "provisioned", number, display }` or
  `{ status: "unprovisioned" }`. Account SID, auth token, API key, API secret,
  TwiML app SID, and `JUDGE_PIN` never leave the route.

### 4.14 Docs page

`src/components/docs/*` owns `/docs`.

- `SystemDocsView.tsx` renders the static architecture page. `docs.copy.ts`
  holds the routes, TwiML template, schema tables, failover rows, rate limits,
  retention rows, and known gaps.
- The page does not read SQLite, a provider, or the environment.
- The TwiML template uses environment labels such as `PUBLIC_BASE_URL` and
  `SESSION_KEY`; it does not contain `app.example.com` or `{{}}`.
- The page states six SQLite tables, a 2,000 ms LLM failover, TTS fallback
  through `/twiml/after`, a 7,200-character context cap (about 1,800 tokens,
  approximate), a manual 30-day turns and events purge with memory nodes
  retained, the real 20 outbound callbacks per day cap, and the known gaps.

### 4.15 Session access modules

Behavioral contract. Exact export names are set by the implementation.

- `src/lib/session-cookie.ts` owns the cookie format and crypto. It signs a
  `client:web_<uuid>` key with HMAC-SHA256 using `SESSION_COOKIE_SECRET`, produces
  the `Set-Cookie` value for `obo_session`, and verifies an inbound cookie,
  returning the bound key or null. It also produces and clears `obo_judge`.
- `src/lib/auth-guard.ts` is the route guard. It reads the cookie from the
  request, resolves the requested key from the query or body, and returns one of:
  allowed, `401` (cookie missing, invalid, or expired), `403` (key outside the
  binding, or a PSTN E.164 key without `obo_judge`).
- `src/lib/api-rate-limit.ts` is the sliding-window limiter. It is keyed by IP
  and, when present, the signed session, holds counters in process memory, and
  returns the `retryAfterSeconds` value the route puts in the 429 body and
  `Retry-After` header.
- The cookie secret has a development fallback. Production must set
  `SESSION_COOKIE_SECRET` to a long random value. Rotating it invalidates every
  cookie.

### 4.16 Access contract (401 / 403 / 429)

| Status | Condition | Response |
| --- | --- | --- |
| 401 | Session cookie missing, invalid, or expired on a guarded route | JSON error, no session data |
| 403 | Requested key is outside the cookie binding; PSTN E.164 key without `obo_judge`; wrong unlock key | JSON error, no session data |
| 429 | Sliding-window limit exceeded | `{ "error": "RATE_LIMITED", "retryAfterSeconds": <n> }` plus `Retry-After` |

Guarded routes: `/api/session/live`, `/summary`, `/dossier`, `/transcript`,
`/reset`, `/api/simulate/turn`, `/api/twilio/token`, `/api/judge/session`, and
`/api/judge/seed`. `/api/session/bootstrap` is public and issues the cookie.
`/api/judge/unlock` and `/api/judge/lock` are the judge cookie pair.

### 4.17 Cookie contract

| Cookie | Bound to | Flags | Set by | Cleared by |
| --- | --- | --- | --- | --- |
| `obo_session` | `client:web_<uuid>` | HttpOnly, SameSite=Lax, Path=/, Secure over HTTPS, HMAC-SHA256 | `POST /api/session/bootstrap` | Expiry, bootstrap, or secret rotation |
| `obo_judge` | Judge unlock | HttpOnly, SameSite=Lax, Path=/, Secure over HTTPS | `POST /api/judge/unlock` | `POST /api/judge/lock` or expiry |

Neither cookie is readable by page scripts. `obo_session` does not grant access to
another browser key, and neither cookie grants Twilio credentials.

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
- `npm run dev` serves `/`, `/call`, `/ending`, `/docs`, and `/judge`;
  `/about` and `/?judge=1` return permanent redirects.
- `/api/session/live` and `/api/session/summary` return 404 for an unknown key
  and never create a session.
- `/api/session/live` and `/api/session/reset` return 401 without `obo_session`,
  403 for a mismatched key or a PSTN key without `obo_judge`, and 429 with
  `Retry-After` when a limit is exceeded.
- With `SIMULATION_MODE=1`, `POST /twiml/voice` returns valid XML, reset and
  judge seed endpoints work, and the relay answers a scripted prompt.
- No secrets in the repo; `.env.example` documents every variable.

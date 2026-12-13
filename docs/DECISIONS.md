# Off by One - Decision Log

**Status:** living document
**Scope:** product and architecture decisions that resolve conflicts between the PRD, the design kits, and the v0.1 scaffold
**Related:** `docs/PRD.md` (canonical product source), `docs/ARCHITECTURE.md` (module contracts), `docs/PROJECT_AUDIT.md` (defects and remediation)

Each entry records the decision, the context that forced it, the rationale, and the consequences we accept.

---

## D1 - `/` is the immersive experience; `/about` is the marketing landing

**Status:** superseded by D12 (IA v2.3). Kept for history.

**Decision.** The root route `/` renders the immersive experience: a dark landline stage, one dominant `Pick Up` action, the chapter rail, live telemetry, and `?judge=1` support. The full five-section marketing page from the landing kit lives at `/about`.

**Context.** PRD section 7 requires the public URL to "stay clean and immersive (dark landline aesthetic, single Pick Up button)". The landing kit was built as a five-section marketing page and assumed it would own `/`.

**Rationale.** The judging moment is the phone call, not a scroll. A judge who opens the URL should be one click from the experience, not four sections down. Keeping the marketing page preserves all of the kit's work without violating the PRD.

**Consequences.**
- Two public surfaces to maintain and keep visually consistent.
- The `/about` page needs its own metadata and a clear "start the call" CTA back to `/`.
- Internal links that assumed a single long page must point to `/about#the-arc`, `/about#judge-view`, and so on.
- Resolves audit P3 and remediation P0-1.

---

## D2 - Judge mode is `/?judge=1`; `/judge` redirects

**Status:** superseded by D12 (IA v2.3); the redirect direction is reversed. Kept for history.

**Decision.** Judge mode is a query parameter on the immersive route. `/judge` issues a permanent redirect to `/?judge=1`.

**Context.** PRD section 7 specifies `?judge=1`. The landing kit hardcodes `/judge` in three places (`offbyone-landing.en.json:291,359`; `offbyone-hero.en.json:21`).

**Rationale.** The PRD is the product source of truth, and "a mode, not a route" avoids duplicating the phone UI and the realtime panel. The redirect keeps existing kit links and any printed Devpost URL working.

**Consequences.**
- One implementation of the judge panel, mounted conditionally.
- Redirect must be a 308/301 in `next.config.ts` or an App Router `redirect()`, not a client-side push.
- Deep links to `/judge?session=...` must preserve the query string in the redirect.
- Resolves audit P2 and H4.

---

## D3 - One canonical content JSON: `offbyone-landing.en.json`

**Decision.** `src/content/offbyone-landing.en.json` is the only landing content file. Its structure is the schema the components read, including `theArc.chapters`. `offbyone-hero.en.json` is retired.

**Context.** Two JSON files exist with incompatible schemas: the hero handoff exposes top-level `chapters` (`offbyone-hero.en.json:57`), while the landing kit nests them under `theArc.chapters` (`offbyone-landing.en.json:107-113`). The two hero components differ by five lines because of this.

**Rationale.** Duplicate content always drifts. One file means one place to fix copy, one schema to type, and one import path for every component.

**Consequences.**
- The handoff component must be updated to import the canonical file and read `theArc.chapters` before it is used.
- `off-by-one-hero-handoff/content/offbyone-hero.en.json` stays in the kit archive as historical material but is not copied into `src/`.
- Any future localization follows the same pattern: one file per locale, same schema.
- Resolves audit H1, H2, and remediation P0-2.

---

## D4 - Chapter pacing: Calls 1-3 low, Call 4 high, Call 5 low

**Decision.** `interruptSensitivity` is `low` for chapters 1, 2, and 3, `high` for chapter 4, and `low` for chapter 5.

**Context.** PRD section 6.3 is explicit. Both content JSON files say `medium` for chapters 1 and 2 (`offbyone-landing.en.json:123,137`; `offbyone-hero.en.json:65,77`), which would make the marketing copy disagree with the runtime config.

**Rationale.** The arc is guarded, guarded, guarded, urgent, unhurried. Adding a `medium` state in the middle weakens the contrast that the Call 4 stress test depends on.

**Consequences.**
- `CHAPTER_CONFIG` in `src/lib/state-machine.ts` is the runtime source of truth; content JSON must match it.
- The Call 4 demo beat must show the transition from `low` to `high` on the judge panel.
- If `medium` is ever wanted, it becomes a deliberate change to PRD 6.3, not a copy edit.
- Resolves audit P1 and remediation P2-5.

---

## D5 - Transcript export is `.txt`

**Status:** the public product export remains `.txt`. D14 and D15 add labeled judge JSON artifacts; they do not replace this decision.

**Decision.** The public product action downloads a plain text transcript named with the session key and date, for example `off-by-one-transcript-web_abc123.txt`. The public product export is `.txt`; labeled judge JSON artifacts are a separate developer surface.

**Context.** PRD section 7 says `Export Transcript (.txt)` and frames it as proof that no audio is stored. The landing kit label says `Download Session Log JSON` (`offbyone-landing.en.json:288`).

**Rationale.** A text file is legible to a judge without tooling, matches the privacy story ("text only, no audio"), and avoids exposing internal schema or timestamps that need explanation.

**Consequences.**
- The export route reads `turns` for the session, orders by `created_at`, and streams `text/plain; charset=utf-8`.
- JSON remains available through the judge session API and labeled judge artifacts, but not as the advertised public transcript action.
- Resolves audit P4 and L13.

---

## D6 - Simulation first: builds and demos without credentials

**Decision.** With `SIMULATION_MODE=1` and no provider keys, the app must install, build, run, and demonstrate the full state machine locally. Real Twilio, Deepgram, Gemini, OpenAI, and ElevenLabs adapters activate only when their environment variables exist.

**Context.** Judging and development cannot depend on live credentials or a funded Twilio balance at every moment. The PRD also requires a fresh clone to run a first local call in under 60 seconds.

**Rationale.** Deterministic mock providers make the product testable, keep CI free, and let a reviewer see the memory graph, gates, and endings without spending credit. It also protects the demo from provider outages.

**Consequences.**
- Every provider boundary needs a mock implementation with the same interface as the real adapter.
- The UI must label simulated mode honestly, so a judge never mistakes a mock call for a live PSTN call.
- Tests run against mocks; a small number of opt-in integration tests exercise real providers.
- `SIMULATION_MODE=1` must be documented in `README.md` and `.env.example`.

---

## D7 - SQLite via better-sqlite3 with WAL; `flags_json` added to `sessions`

**Decision.** Persistence is SQLite through `better-sqlite3` in WAL mode on a persistent volume. The `sessions` table adds a `flags_json` column beyond the column list in PRD section 5.

**Context.** PRD section 5 lists `sessions(session_key, chapter, trust, caller_name, ending_branch, active_config_json, updated_at)`. The gate logic needs durable booleans and counters: `factCount`, `opinionCaptured`, `calmed`, `escalated`, `endingDelivered`. Deriving them from `memory_nodes` on every turn is possible but fragile: a node can be edited or low-confidence, and `calmed`/`escalated` are turn-level judgments with no natural node kind.

**Rationale.** `flags_json` is a single TEXT column, `NOT NULL DEFAULT '{}'`, holding a small, versioned JSON object. It keeps gate state atomic with the session row, avoids schema churn for each new gate, and lets the state machine stay a pure function over `SessionRecord`. This is a deliberate, justified deviation from the PRD's literal column list, not an accident.

**Consequences.**
- `flags_json` is validated on read and defaults to zeroed flags for legacy rows.
- SQLite has no JSON constraint by default; application code owns the shape, and a schema version field guards migrations.
- WAL gives concurrent readers while the relay writes; the relay and Next.js server must share the same database file, not separate copies.
- The PRD remains the product source; this deviation is recorded here and referenced from the audit (P6).

---

## D8 - Tailwind 3 plus CSS variables as the token bridge; no runtime token generator

**Decision.** Styling is Tailwind CSS 3 with the design tokens exposed as CSS custom properties in `globals.css`. The Tailwind theme maps to those variables where practical. There is no build step or runtime script that generates tokens from `tokens.json`.

**Context.** Three token sources already disagree: `design-tokens.css`, `tailwind.theme.snippet.ts`, and `tokens.json` (audit B2). A generator was considered to make one source authoritative.

**Rationale.** Tailwind 3 is stable, well understood, and already in `package.json`. CSS variables give runtime theming and a clean bridge between brand tokens and utility classes without adding a codegen dependency or a watch process. A generator is the right answer only once the palette stops changing weekly; right now it would add ceremony without removing the real problem, which is that components hardcode hex values instead of using tokens.

**Consequences.**
- `src/app/globals.css` is the single runtime token surface; `tokens.json` and the Tailwind snippet must be kept in sync manually until a generator is justified.
- Components must use token-backed classes or `var(--obo-*)`, never raw hex. This is enforced in review and tracked in the audit (L8).
- Revisit a generator only after the palette is frozen for the submission.
- Tailwind 4 is explicitly out of scope for the hackathon window.

---

## D9 - One container, one public port, Caddy in front of Next and the relay

**Decision.** Production runs as a single container. Caddy listens on the public
port, proxies `/ws` to the relay on an internal port, and proxies everything else
to Next.js. SQLite and `metrics.jsonl` live on one persistent volume at `/data`.

**Context.** The relay writes sessions, nodes, turns, and events while Next.js
reads them for the judge panel. Running the two as separate Fly process groups
would put them on different machines and different volumes, so the judge panel
would read a different database than the call writes. A raw TCP service for the
WebSocket would also need separate TLS handling.

**Rationale.** One origin gives `wss://host/ws` and `https://host` the same
certificate and hostname, which matches `PUBLIC_BASE_URL` and `RELAY_WS_URL`.
One volume gives all processes the same SQLite file. One healthcheck target
simplifies Fly and Railway.

**Consequences.**
- `scripts/start-all.mjs` supervises Next, the relay, and Caddy, and forwards
  signals so the container exits cleanly.
- The relay must bind loopback only; Caddy is the only public listener.
- Local development can still run `npm run dev` and `npm run relay` separately.
- Deployment docs must explain the volume mount and the `/ws` proxy.

---

## D10 - Outbound callback rate limits are persisted, not in-memory

**Decision.** Outbound callback limits are stored in SQLite and survive process
restarts. The limits are 1 per session per minute in Judge Mode, 1 per hour for
public browser callbacks, 1 per PSTN number per hour, and 20 outbound callbacks
per day globally across browser and PSTN. The PRD's global 50 calls per day cap
is planned and is not implemented in the current code.

This decision covers the callback ledger only. The API request limiter added in
D17 is in-memory by design; it is a different control with different
consequences.

**Context.** The v0.1 callback route used a `Map` in process memory. A restart
or a second process resets the toll-fraud guard.

**Rationale.** The PRD treats anti-fraud as a hard requirement, and an in-memory
counter is not a guard. A small `outbound_calls` table with timestamps is enough
for a single-container deployment and makes the limits auditable.

**Consequences.**
- Add an `outbound_calls` table and index on `created_at`.
- The callback route checks the table inside a transaction before placing a call.
- Tests must prove the limits survive a new DB connection.

---

## D11 - Transcript export reads a dedicated text endpoint

**Decision.** `GET /api/session/transcript?key=...` returns
`text/plain; charset=utf-8` with every turn in chronological order. The judge
panel and the landing shell download that endpoint, not the capped judge JSON.

**Context.** The v0.1 shell reused `GET /api/judge/session`, which returns at
most 40 recent turns for the panel. A judge exporting a full session would get a
truncated transcript.

**Rationale.** One purpose per endpoint. The judge JSON stays small and fast for
polling; the transcript endpoint can stream the full session without bloating
the panel payload.

**Consequences.**
- The endpoint validates the session key and returns 404 for unknown sessions.
- No audio is read or written; only `turns.text` is exported.
- Both the landing shell and the judge panel use the same download helper.

---

## D12 - IA v2.3: `/` is the landing, `/call` is the product, `/judge` is the dashboard

**Decision.** The public information architecture is:

- `/` - Switchboard Editorial landing page, the public marketing entry.
- `/call` - the voice call experience, the product itself.
- `/judge` - the Live Judge Dashboard, a dedicated judge workspace.
- `/about` - permanent redirect (308) to `/`.
- `/?judge=1` - permanent redirect (308) to `/judge`, so old links keep working.
- `/lab/*` - internal design experiments, `noindex`, not part of the product.

`ExperienceHome` (the old immersive root) is retired from the public route. Its call UI is available at `/call`.

**Context.** D1 made `/` the immersive experience and `/about` the marketing landing, with judge mode as `/?judge=1` (D2). The Live Judge Dashboard needs a stable URL that a judge can open directly and keep in a second tab. A query parameter on the marketing root cannot serve that role cleanly, and the public entry should show the product story before the call.

**Rationale.** A dedicated judge workspace needs a stable URL. The landing is the public entry. The call is the product. Redirects preserve old links and printed Devpost references.

**Consequences.**
- Supersedes D1 and reverses D2's redirect direction. Both stay in the log as historical decisions.
- `/about` and `/?judge=1` must be server-side permanent redirects (308), not client-side pushes.
- Internal links, the README quickstart, the demo script, and Devpost instructions use `/judge` and `/call`.
- `/lab/*` is excluded from the product and must emit `noindex`.
- Resolves the route portion of remediation P0-1; the telemetry portion remains P0-7.

---

## D13 - Dashboard data policy: live session first, labelled sample fallback

**Decision.** The Live Judge Dashboard reads live data from `GET /api/judge/session` every 2.5 seconds, plus the `call_state` row for the active session. When no live session exists, the dashboard renders sample data behind a visible SAMPLE badge and never presents sample values as live. Reset, callback, and export controls report the real API result; there is no fake success. TTS first byte and relay jitter read "not measured" until they are instrumented.

**Context.** Audit P0-7 and L12 flagged sample telemetry presented as live. A dashboard that invents success or latency numbers fails the honesty rule in the demo script and the Devpost real-vs-simulated block.

**Rationale.** Judges need a dashboard that works before a call starts and still tells the truth. A labelled sample state is honest and useful; fabricated live values are neither.

**Consequences.**
- `call_state` stores one row per session with `active`, `started_at`, `updated_at`, and `last_event`.
- `/api/judge/session` returns `runtime` and `callState` beside the existing session, nodes, turns, gates, events, and latency fields.
- When no session exists or the first payload fails, the page shows a visible SAMPLE DATA badge and banner. An existing session with no active call is labeled LIVE DATA plus CALL ENDED or NO CALL; it is not relabeled as sample.
- Unmeasured metrics remain "not measured"; they are never replaced with synthetic live values.
- P0-7 is mitigated by the badge until real first-byte and relay instrumentation ships.

---

## D14 - Core pages integration: one `/call`, kit visuals, real data, simulation fallback, no fake phone or stats

**Decision.** The integrated core pages are:

- `/call` is the single call surface. It uses `useCallSession` and `CallStageView`; the older `CallExperience` is retained for rollback only.
- The stage keeps the kit's three-column visual language and reads real session data from `GET /api/session/live` every 2 seconds while a call is active or the voice leg is registered.
- The Twilio Voice SDK controller is preferred. If Twilio is unconfigured, the token is rejected, or the device fails to register, the same page exposes a text simulation through `POST /api/simulate/turn` against the same session state machine.
- The `#call-pstn` modal reads `GET /api/twilio/pstn`. It shows `provisioned` with the real number, or `unprovisioned` with no number and no QR code. It never invents a phone line.
- `/ending` and `/docs` are core pages. `/ending` is the post-Call-05 dossier. `/docs` is the static system architecture page.
- No core page presents a fake phone number, QR code, latency figure, stat, or success message.

**Context.** The v0.1 `/call` route rendered the older `CallExperience` and the judge panel carried the main telemetry. The kit handoff added a three-column stage, an ending dossier, a PSTN modal, and a docs page. The integration had to keep the visuals without presenting design-sample data as live.

**Rationale.** One call surface prevents duplicated call state. A simulation fallback keeps the state machine testable without credentials. A status modal backed by configuration is more honest than a hardcoded number or QR.

**Consequences.**
- `/call` owns the call controller and no longer renders `CallExperience`. `CallExperience` stays in the tree for rollback.
- `/api/session/live` is read-only and returns 404 for an unknown session. It never creates a row.
- `/api/twilio/pstn` returns only the E.164 number and a display form. It never returns account credentials or `JUDGE_PIN`.
- The PSTN modal must report `unprovisioned` until the deployed environment has a valid number.
- Docs and demo instructions use `/call` for the call UI and `/judge` for the dashboard.

---

## D15 - Ending dossier read model: delivered only when the branch and flag agree

**Decision.** `src/lib/ending-view.ts` builds the ending dossier from stored data:

- `delivered` is true only when `session.endingBranch !== null` and `session.flags.endingDelivered === true`. The branch is labeled `YOUR ENDING`.
- When `session.endingBranch === null`, the dossier uses `resolveEnding(session.trust, session.flags.factCount)` for a `PROJECTED` or `PREVIEW` branch. It does not claim that ending was delivered.
- When a branch is stored but `endingDelivered` is false, the dossier shows the recorded branch and states that the ending was not delivered.
- Evidence comes from real `memory_nodes`, highest confidence first, capped at six. No synthetic quotes.
- Call 05 duration comes from `call_state.started_at` and `call_state.updated_at`; it is null when either timestamp is missing or invalid.
- There is no five-call history table. `sessions` is one row per session key, and `turns` is the only per-conversation row set.

**Context.** The landing kit and older judge views could show a branch or duration before a call delivered one. The dossier needs to distinguish an achieved ending from a projection without inventing evidence.

**Rationale.** A judge can read the real outcome, the projected outcome, and the missing-ending state without guessing which one is live. Deriving everything from the stored session keeps the page reproducible.

**Consequences.**
- The branch switcher shows `YOUR ENDING` for the delivered branch and `PROJECTED` or `PREVIEW` for other branches.
- The dossier APIs are read-only: `/api/session/summary` and `/api/session/dossier` never create a session.
- D5 still holds: the public product transcript export is `.txt`. The JSON dossier is a labeled judge and developer artifact, not the advertised transcript export.
- The dossier offers a reset that sends a JSON body with the session key and returns to Call 01.

---

## D16 - Signed session cookie for browser keys; judge unlock for PSTN keys

**Decision.** Browser session access is bound to a signed HttpOnly cookie.

- `POST /api/session/bootstrap` issues `obo_session`, an HMAC-SHA256 signed cookie
  tied to `client:web_<uuid>`. The secret is `SESSION_COOKIE_SECRET`.
- Browser session reads and writes require that cookie: `/api/session/live`,
  `/summary`, `/dossier`, `/transcript`, `/reset`, `/api/simulate/turn`,
  `/api/twilio/token`, `/api/judge/session`, and `/api/judge/seed`.
- PSTN E.164 keys (`+1...`, `+62...`) return `403` unless judge access is present:
  a valid `obo_judge` cookie or a valid `x-judge-pin` header for scripts.
- `POST /api/judge/unlock` takes `{key}`, validates `JUDGE_ACCESS_KEY` (fallback
  `JUDGE_PIN`) with `timingSafeEqual`, and sets `obo_judge`.
  `POST /api/judge/lock` clears it.
- There is no login wall. A browser gets a cookie automatically and the product
  never asks for an account.

**Context.** Session keys were bearer secrets. Anyone who saw a key in a log, a
screenshot, or a shared URL could read or reset that session. PSTN keys are worse:
they are the caller's E.164 number, so a leaked key is also personal data.

**Rationale.** An HMAC cookie binds the browser that requested a key to the browser
that presents it, without adding accounts, passwords, or a user table. It closes
the casual key-copy path and gives the server a cheap authenticity check. PSTN
sessions are operator data rather than the caller's own browser session, so they
need a separate judge gate instead of a browser binding.

**Consequences.**
- `SESSION_COOKIE_SECRET` is required in production. The development fallback is
  insecure and must never be deployed.
- Rotating the secret invalidates every issued cookie. That is the incident lever,
  and it signs out every browser.
- Cookies are stateless, so there is no per-session revocation list. Both have a
  30 day max age and are `Secure` only when `PUBLIC_BASE_URL` is HTTPS.
- The auth guard also accepts `x-judge-pin` as judge access for scripts. That
  makes the judge key itself a credential even without the unlock cookie.
- The judge cookie is not an account. It unlocks PSTN inspection, not the callback
  endpoint, which keeps its own PIN check.
- The signed cookie is not a login wall and must not be described as one. It also
  does not stop a caller from bootstrapping many browser keys; D17 covers the
  request-rate side.
- Bootstrap signs a caller-supplied `client:web_<uuid>` key so older clients keep
  working. A leaked browser key can still be exchanged for a cookie; the cookie
  blocks casual cross-site and URL replay, not key theft.

---

## D17 - Sliding-window API rate limits, in-memory per Next process

**Decision.** Four API routes use a sliding-window limiter keyed by IP and, when
the request carries one, the signed session:

| Route | Limit |
| --- | --- |
| `/api/twilio/token` | 20 per minute |
| `/api/simulate/turn` | 30 per minute |
| `/api/session/reset` | 10 per minute |
| `/api/judge/unlock` | 5 per minute |

A breach returns HTTP `429` with JSON
`{ "error": "RATE_LIMITED", "retryAfterSeconds": <n> }` and a `Retry-After`
header. The limiter lives in process memory in the Next.js server. It resets on
restart and is not shared with the relay process.

**Context.** The token, simulate, reset, and unlock routes were cheap to script.
The callback routes already had durable SQLite limits (D10), but those counters
exist to stop toll fraud on outbound calls, not to absorb a request flood.

**Rationale.** A small in-memory window is enough for the hackathon window: it
adds no write to every request, no schema change, and no new dependency, and it
stops the obvious burst. The callback ledger stays durable because a restart must
not reset a spend guard; a request burst after a restart is less costly.

**Consequences.**
- Do not describe the API limiter as durable or global. A restart clears it, and a
  multi-instance deployment would count per instance.
- The relay has no view of these counters, and the limiter does not cover
  WebSocket connections.
- A caller can still bootstrap many sessions; the limits are per IP plus session,
  not a hard identity cap.
- Migrate the counters to SQLite or the reverse proxy if the deployment scales
  beyond one process or if restarts become frequent.
- Tests should assert the `429` status, the JSON shape, and the `Retry-After`
  header, not just that a request eventually fails.

---

## D18 - TwiML signature validation and a To allowlist

**Decision.** Treat the TwiML webhooks as untrusted input until two checks pass.

- `/twiml/voice` and `/twiml/after` validate `X-Twilio-Signature` when
  `TWILIO_AUTH_TOKEN` is configured. The digest is HMAC-SHA1 over the full request
  URL followed by every POST parameter, sorted by name, concatenated as
  `name + value`, using the auth token as the key.
- A missing or invalid signature returns `403`. No session row is created and no
  TwiML is returned. `TWILIO_VALIDATE_SIGNATURE=0` disables the check explicitly.
  With no `TWILIO_AUTH_TOKEN`, unsigned local requests are skipped.
- `/twiml/voice` applies a `To` allowlist after the signature check:
  `client:web_` identities, the configured `TWILIO_PHONE_NUMBER`, and E.164
  prefixes in `TWILIO_ALLOWED_TO_PREFIXES` (default `+1,+44,+61,+65,+62` for
  US/CA, GB, AU, SG, ID). Anything else gets a short `<Say>` and `<Hangup>`.
- Validation order is signature, allowlist, then session lookup/creation, then
  TwiML.

**Context.** The token route already required a signed `obo_session` cookie and
had a 20/min limiter (D16, D17). Those controls raise the cost of minting but do
not bound the destination. A caller who bootstrapped a browser session could still
use the Voice grant to make `/twiml/voice` answer any `To` the TwiML App sent.
Separately, anyone who knew the webhook URL could POST to it and create junk
sessions (audit T1 and T8).

**Rationale.** The app already knows the browser identity shape, the project
number, and the six allowed regions, so a local allowlist is cheap and does not
need a provider call. Signature validation is the standard Twilio webhook
authenticity check and reuses the auth token that is already required for REST
calls. Putting both checks before `getOrCreateSession` means a rejected request
cannot pollute the memory graph, which is the actual harm in T8.

**Consequences.**
- A production deployment must set `TWILIO_AUTH_TOKEN`; otherwise the signature
  check is silently skipped, which weakens the webhook. The token is already
  required for the callback route.
- `TWILIO_ALLOWED_TO_PREFIXES` and the Twilio Console geo list are two layers.
  Keep them in sync; the app rejects first, and the console can still reject a
  destination the app allowed.
- A real inbound call from a country outside the prefix list is rejected by the
  app even if Twilio geo would allow it. That is intentional for the six-region
  judge plan, and it must be updated deliberately if the plan changes.
- Local curl smoke tests without a signature work only while the auth token is
  empty. Documented in `docs/TWILIO_SETUP.md` section 6.1.
- The residual risk moves from destination control to token minting: bootstrap is
  open, the API limiter is in-memory, and there is no global 50/day cap.
- Resolves audit T8 and the `To` portion of T1. T1 stays open for bootstrap and
  limiter durability.

---

## D19 - Security & Access tab on the judge dashboard

**Decision.** Add a `Security & Access` tab to `/judge` that shows the current
security posture from real route responses and stored state:

- session integrity: whether the signed `obo_session` cookie is valid and whether
  `obo_judge` is present;
- rate-limit policy: the four API windows and the durable callback limits, with
  the in-memory caveat stated;
- PSTN unlock and lock controls, using the existing `/api/judge/unlock` and
  `/api/judge/lock` routes;
- the public browser session, including the masked key and bearer type;
- client-observed audit events, meaning events the browser actually saw, not
  synthesized entries;
- an enforced-endpoint matrix that marks each route as enforced, partial, or
  planned.

**Context.** The dashboard showed transcript, memory, trust, latency, and relay
status, but a judge could not see the access layer that the README and security
document describe. The unlock panel existed only as a gate for a locked PSTN
session, and the enforced-vs-planned status lived in `docs/SECURITY.md`.

**Rationale.** A security claim is more credible when the running app shows the
state it enforces. A dedicated tab keeps the call narrative panels uncluttered
while giving a technical judge one place to check the cookie, the unlock, the
limits, and the endpoint matrix. Reading real route results keeps the tab honest:
a failed unlock shows as failed, and the in-memory limiter is labeled as such.

**Consequences.**
- The tab is read-only except for unlock and lock, which call the existing routes.
  It does not add a new authentication path or a second cookie.
- The enforced-endpoint matrix is derived from the same policy used by
  `docs/SECURITY.md`. If a route changes, both must change together.
- The tab must not claim a durable limiter or a global 50/day cap. Those remain
  planned and are shown as partial or planned.
- No live browser or PSTN proof is recorded for the tab yet; status is code and
  contract status until the Devpost test steps run on the deployment.

---

## D20 - UI interaction hardening without a component kit

**Decision.** Fix the highest-impact interaction and accessibility gaps inside
the existing components, and add only one small runtime dependency
(`react-json-view-lite` for the judge dossier preview). Do not adopt a UI kit,
chart library, audio visualizer, or table/grid package.

The concrete changes:

- `/judge` tabs use the ARIA tabs pattern with manual activation, roving focus,
  and valid `aria-controls` references.
- The gates and relay panels use semantic tables.
- `Preview JSON` renders the exact payload that `Export JSON` downloads, from
  one shared builder, and is disabled in sample mode.
- Twilio volume levels move from React state to a ref plus CSS custom
  properties, read by one `requestAnimationFrame` loop.
- The meter is `aria-hidden` to assistive technology, has one transition-only
  status line, a freeze control, and a reduced-motion update cap.
- The transcript follows new turns only when the reader is pinned to the bottom,
  and otherwise offers `Jump to latest`.
- The docs TwiML block has a filename header and a real clipboard copy button.

**Context.** The UI already worked, but the volume event path re-rendered the
stage up to 60 times per second, the transcript could steal reading position, and
the judge view switcher used two `aria-pressed` buttons instead of a tablist.
Research into headless primitives, charting, audio, motion, docs, and component
galleries found no library that improved these surfaces enough to justify its
bundle, license, or visual defaults.

**Rationale.** The defects are in the interaction model, not in missing widgets.
A primitives library would add 9 to 37 kB gzip per route and still require a full
restyle. A chart library would manufacture a time series the data does not have.
Audio visualizer libraries are built for recorded files or other transports, and
some carry AGPL or LGPL obligations. Fixing the local code keeps the Swiss visual
system, the WCAG posture, and the zero-login contract intact.

**Consequences.**
- Client bundle growth is limited to `react-json-view-lite` at roughly 2.2 kB
  gzip on `/judge`.
- The custom tab and meter code must keep its keyboard and reduced-motion tests;
  it is not backed by a vendor's accessibility program.
- `react-json-view-lite` exposes collapsible JSON without full tree semantics.
  The raw payload remains downloadable, and the preview is an inspection aid,
  not the canonical record.
- Base UI, Radix, Motion, number-flow, Pagefind, and Velite remain deferred until
  a concrete requirement appears. View Transitions wait for React 19.3 and
  Next 16.3.
- The live Twilio volume path is still unverified against a real carrier call.
  The code path and the decorative fallback are tested separately.

---

## Open questions

These are unresolved and should be answered before the Jan 8 gate.

1. **PSTN or browser first for judging?** The PRD lists browser callback as primary and a permanent PSTN number as required by the rules. Do we optimize the demo video and judge instructions for browser-to-browser (cheaper, more reliable) or for a real phone call (more visceral, more carrier risk)? Current lean: browser for the live demo, PSTN number visible and working for judges who prefer it.

2. **Should `/` eventually merge the marketing hero?** **Closed by D12:** `/` is now the Switchboard landing and `/call` is the separate call experience. The old immersive root is retired from the public route.

3. **Which ElevenLabs voice id?** The PRD locks the performance direction (understated North American female, mid-30s to early 40s, close-mic, slight rasp) but not a specific voice. We need one id for the demo and a documented fallback to Google Neural2. Audition at least three candidates against the Call 1 and Call 5 scripts.

4. **How should simulated mode be labelled in the UI?** A persistent badge is honest but breaks immersion during the demo. A one-line disclosure under the call button may be enough. Needs a design call.

5. **Do the kit zips stay in the submission repo?** They are byte-identical archives and add 28.6 MB. Keeping them proves provenance; removing them keeps the clone fast. Current lean: keep the folders, drop the zips before the final submission.

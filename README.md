# Off by One

**A serialized voice fiction where a wrong number remembers you.** Five calls with Mira Halvorsen, one persistent memory graph, and three endings shaped by what you choose to tell her.

Mira is packing up her late father's house. She dialed one digit off. By Call 2 she is calling back on purpose, and by Call 5 the house, the friendship, and what she remembers about you depend on the conversation. This is not a chatbot on a phone line: chapter progression is enforced in server code, memory is extracted asynchronously between turns, and the character has an agenda, a live trust meter, and a reason to call you back.

Built for the Twilio Voice AI Hackathon, Track 2: The Voice-First NPC.

**Session progress recap:** [docs/PROGRESS.md](docs/PROGRESS.md)

---

## Live demo

| Item | Value |
| --- | --- |
| Web app | `https://<your-domain>` - TODO: add deployed URL |
| Judge mode | `https://<your-domain>/judge` (old `/?judge=1` links redirect) |
| Ending dossier | `https://<your-domain>/ending?session=<session-key>` |
| System docs | `https://<your-domain>/docs` |
| PSTN number | `+1 <your-twilio-number>` - TODO: add live number |
| Judge access key | `JUDGE_ACCESS_KEY` (falls back to `JUDGE_PIN`) - TODO: provide the key in the Devpost testing instructions |

No credentials are committed to this repository. If a link above still contains a placeholder, the deployment is not final yet; run the app locally with the quickstart below.

---

## Quickstart (45 seconds after dependencies are cached)

```bash
git clone <repo-url> off-by-one
cd off-by-one
npm install
cp .env.example .env.local
npm run dev          # terminal 1: Next.js on http://localhost:3000
npm run relay        # terminal 2: Conversation Relay WebSocket bridge
npm test             # state machine, gates, endings, API contracts
npm run build        # production build check
```

On Windows PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`.

Two variables are required outside local development: `SESSION_COOKIE_SECRET` signs the `obo_session` cookie and must be a long random value, because the development fallback is insecure; `JUDGE_ACCESS_KEY` gates PSTN session inspection and falls back to `JUDGE_PIN`. Browser users get a session cookie automatically, so there is no login wall in either mode.

The Twilio webhook settings harden the routes. When `TWILIO_AUTH_TOKEN` is set, `/twiml/voice` and `/twiml/after` validate `X-Twilio-Signature` and return 403 on a missing or invalid signature. `TWILIO_VALIDATE_SIGNATURE=1` is the default; set it to `0` only to disable the check deliberately. `TWILIO_ALLOWED_TO_PREFIXES` defaults to `+1,+44,+61,+65,+62` (US/CA, GB, AU, SG, ID) and bounds the destinations a browser call may dial, alongside `client:web_` identities and `TWILIO_PHONE_NUMBER`.

Run `npm run dev` and `npm run relay` side by side in two terminals; run `npm test` and `npm run build` in a third. Then open `http://localhost:3000/` for the landing, `http://localhost:3000/call` to start a call, and `http://localhost:3000/judge` for the dashboard. With the default `SIMULATION_MODE=1`, this works with no Twilio, LLM, or TTS account.

### Relay smoke test

With `npm run relay` running in another terminal, exercise the Conversation Relay protocol end to end:

```bash
RELAY_PORT=8081 DATABASE_PATH=./data/off-by-one.db node scripts/smoke-relay.mjs
```

The script sends a `setup`, reads the chapter opening line, sends one `prompt`, and confirms the streamed `text` chunks, the persisted caller and Mira turns, at least one memory node, and the judge broadcast feed.

### What `SIMULATION_MODE=1` means

Simulation mode swaps every external provider for a deterministic local adapter:

- the LLM returns scripted, chapter-appropriate replies instead of calling Gemini;
- TTS is mocked, so no ElevenLabs quota is consumed;
- the Twilio leg is replaced by an in-process loop that exercises the same relay protocol;
- latency samples are synthetic but flow through the same telemetry code path.

The state machine, SQLite memory graph, trust math, gates, endings, reset, and judge dashboard are the real implementations. Set `SIMULATION_MODE=0` and fill in the provider keys in `.env.local` to use live Twilio, Gemini, and ElevenLabs.

---

## Deployment

Local development stays on `http://localhost:3000` with `npm run dev` plus
`npm run relay`. For a hosted demo, the host order is:

1. Railway Free, the primary no-credit-card host. Runbook:
   `docs/DEPLOYMENT_RAILWAY.md`.
2. Northflank, the more reliable fallback when a card is available. Runbook:
   `docs/DEPLOYMENT_NORTHFLANK.md`.
3. Fly.io, the existing paid fallback. Runbook: `docs/DEPLOYMENT.md`.

Railway Free caveats, stated plainly: 0.5 GB RAM and a 0.5 GB volume, the
service sleeps after 5 to 10 minutes idle, the $5 monthly usage credit stops the
service when exhausted, there is no custom domain, and the region is likely US.
It has been tested at 512 MB with a 275 MB simulation only. No live Railway
deploy and no live Twilio call is claimed here.

The container port contract is the same on every host: `PORT=8080` is the only
public port and Caddy binds it, `APP_PORT=3000` is the internal Next.js port,
and `RELAY_PORT=8081` is the internal relay port.

---

## What is real vs simulated

| Capability | Real in this repo | Simulated / unavailable without credentials |
| --- | --- | --- |
| Five-call arc, gates, trust, endings | Yes - deterministic server code | - |
| Memory graph and session isolation | Yes - SQLite with WAL | - |
| Session access | Signed HttpOnly `obo_session` cookie, PSTN judge unlock, 401/403/429 contract | In-memory rate limiter resets on restart; no login wall |
| TwiML webhook hardening | Twilio signature check (403), `To` allowlist with polite rejection, no session created on rejection | Skipped only when no `TWILIO_AUTH_TOKEN` is configured |
| Judge dashboard, chapter seeding, reset | Yes - reads and writes the local graph | - |
| Call stage | Real Twilio Voice SDK controller and `/api/session/live` polling | Text simulation fallback under `SIMULATION_MODE=1` or when Twilio is unconfigured |
| Browser voice call | Twilio Voice JS SDK when configured | Text simulation fallback when the voice leg is unavailable |
| Transcript | SQLite turns polled by `/api/session/live` every 2 seconds | Text simulation writes the same turns through `/api/simulate/turn` |
| Ending dossier | Real session data, real memory evidence, real Call 05 duration | `PROJECTED` or `PREVIEW` branch when no ending was delivered |
| PSTN line status | `/api/twilio/pstn` reports provisioned or unprovisioned | Unprovisioned until a number is configured; no fake number or QR |
| PSTN inbound number | Twilio number when provisioned | Not simulated |
| Outbound callback | Twilio REST call when configured | Scripted local callback in simulation |
| Mira dialogue | tokenrouter DeepSeek V4.1 Flash when its key is set; Gemini 3.5 Flash-Lite free tier as fallback | Scripted mock provider; optional paid `gpt-4o-mini` only if an OpenAI key is set |
| Voice | ElevenLabs Flash v2.5, Google Neural2 fallback | Mock TTS |
| Latency telemetry | Measured stage timestamps | Synthetic samples through the same code path |

The core pages are integrated. `docs/PROJECT_AUDIT.md` tracks every open defect and the definition of done.

---

## Routes

| Route | Method | Purpose |
| --- | --- | --- |
| `/` | GET | Switchboard Editorial landing page: public marketing entry. |
| `/call` | GET | Immersive call stage: three-column layout, Twilio Voice SDK controller with text simulation fallback, live transcript, memories, trust, mute and end controls, PSTN modal, ending CTA. |
| `/ending` | GET | Post-Call-05 dossier: delivered or projected branch, real memory evidence, Call 05 duration, canonical epilogue, `.txt` transcript, judge JSON dossier. |
| `/docs` | GET | Static system architecture: routes, TwiML template, six SQLite tables, failover, context budget, retention, known gaps. |
| `/judge` | GET | Live Judge Dashboard: transcript, memory graph, trust and gates, latency, projected branch, relay status. |
| `/about` | GET | Permanent redirect (308) to `/`. |
| `/?judge=1` | GET | Permanent redirect (308) to `/judge` for old links. |
| `/twiml/voice` | POST | Validates `X-Twilio-Signature` when the auth token is set (403 on a missing or invalid signature), applies the `To` allowlist, then returns operator pre-roll, CC0 ringback, and `<ConversationRelay>`. |
| `/twiml/after` | POST | Same signature check, then the failover `<Connect>` with `ttsProvider="Google"`. |
| `/api/twilio/token` | GET | Mints a Voice grant for `client:web_<uuid>`. Requires the `obo_session` cookie. Returns 501 without Twilio. |
| `/api/session/bootstrap` | POST | Issues or refreshes the signed, HttpOnly `obo_session` cookie bound to `client:web_<uuid>`. |
| `/api/session/reset` | POST | Wipes one session and returns the fresh record. Requires a matching `obo_session` cookie. |
| `/api/session/transcript` | GET | Full plain text transcript for one session; 404 for unknown keys. Requires the `obo_session` cookie. |
| `/api/session/live` | GET | Read-only call snapshot: session, nodes, last 24 turns, last 24 events, callState, runtime. Never creates a session; 404 for unknown keys. Requires the `obo_session` cookie. |
| `/api/session/summary` | GET | Read-only ending summary: session, all nodes, all turns, last 500 events, callState. Never creates a session; 404 for unknown keys. Requires the `obo_session` cookie. |
| `/api/session/dossier` | GET | JSON attachment for judges and developers: ending view, session, nodes, turns, events, callState. Requires the `obo_session` cookie. |
| `/api/twilio/pstn` | GET | PSTN line status: provisioned with number and display form, or unprovisioned. No secrets. |
| `/api/simulate/turn` | POST | Text simulation turn through the same state machine. Requires the `obo_session` cookie and is limited to 30/min. |
| `/api/judge/session` | GET | Session, nodes, turns, gates, events, latency, runtime, callState. Requires the `obo_session` cookie, or judge access for a PSTN key. |
| `/api/judge/seed` | POST | Seeds chapter 1-5, including high/low trust variants. Requires the `obo_session` cookie. |
| `/api/judge/unlock` | POST | Body `{key}`. Validates `JUDGE_ACCESS_KEY` (fallback `JUDGE_PIN`) and sets the HttpOnly `obo_judge` cookie. |
| `/api/judge/lock` | POST | Clears the `obo_judge` cookie. |
| `/api/judge/callback` | POST | Places the browser callback; PIN-gated for PSTN. |

### Session access and rate limits

There is no login wall. A browser session starts with `POST /api/session/bootstrap`, which issues a signed HttpOnly `obo_session` cookie bound to `client:web_<uuid>`. Browser session reads and writes require that cookie. PSTN E.164 keys (`+1...`, `+62...`) are rejected with 403 unless judge access is present: the `obo_judge` cookie set by `POST /api/judge/unlock` with `JUDGE_ACCESS_KEY`, or a valid `x-judge-pin` header for scripts. `POST /api/judge/lock` clears the cookie.

The TwiML routes are hardened separately. `/twiml/voice` and `/twiml/after` validate `X-Twilio-Signature` (HMAC-SHA1 over the full URL plus sorted POST params with `TWILIO_AUTH_TOKEN`) and return 403 for a missing or invalid signature, before any session is created. When `TWILIO_AUTH_TOKEN` is unset, the check is skipped so local unsigned requests keep working; `TWILIO_VALIDATE_SIGNATURE=0` disables it explicitly. `/twiml/voice` also applies a `To` allowlist: `client:web_` browser identities, `TWILIO_PHONE_NUMBER` for inbound, and E.164 prefixes from `TWILIO_ALLOWED_TO_PREFIXES` (default `+1,+44,+61,+65,+62`). A disallowed destination gets a short spoken rejection and hangup, with no session or ConversationRelay.

| Status | Meaning |
| --- | --- |
| 401 | The session cookie is missing, invalid, or expired. |
| 403 | The requested key is not covered by the cookie, including any PSTN key without a valid `obo_judge` cookie. The TwiML routes also return 403 for a missing or invalid Twilio signature, and `/twiml/voice` returns TwiML rejection for a disallowed `To`. |
| 429 | A sliding-window rate limit was hit. JSON `{error:"RATE_LIMITED", retryAfterSeconds}` plus `Retry-After`. |

Limits are keyed by IP and, when the request carries one, the signed session: `/api/twilio/token` 20/min, `/api/simulate/turn` 30/min, `/api/session/reset` 10/min, `/api/judge/unlock` 5/min. The limiter is in-memory per Next process, so it resets on restart and is not shared with the relay. See `docs/SECURITY.md` and D16/D17/D18 in `docs/DECISIONS.md`.

---

## Architecture

```text
        Caller
   (WebRTC or PSTN)
          |
          v
  Twilio Conversation Relay
   /twiml/voice  /twiml/after
          |
          |  WebSocket (wss://.../ws)
          v
  +---------------------------+
  |  src/server/relay.ts      |
  |                           |
  |  fast path (blocking)     |---- text chunks ----> Twilio TTS
  |  LLM stream -> tokens     |
  |                           |
  |  async sidecar            |
  |  extraction -> trust,     |
  |  nodes, gate check        |
  +------------+--------------+
               |
               v
      SQLite (WAL mode)
      sessions | memory_nodes | turns | events
               ^
               |  /api/judge/*, /api/session/live, /api/session/reset
      Next.js UI
      /  /call  /ending  /docs  /judge
```

The spoken reply never waits for a memory write. The fast path streams tokens to Twilio; the sidecar extracts structured facts, applies the trust delta, checks the hard gate, and pushes an event to the Judge dashboard.

### Judge dashboard

`/judge` is a dedicated workspace for judges. It shows the live transcript, the SQLite memory graph, the trust meter and chapter gates, turn latency, the projected Call 5 branch, and relay status. The page polls `/api/judge/session` every 2.5 seconds and reads the local SQLite graph and `call_state` row for the current session. If no live session exists, the page carries a visible SAMPLE DATA badge and banner instead of presenting placeholder numbers as live. Its footer links to `/docs` and, when a session exists, to `/ending?session=...`. Old `/?judge=1` links permanently redirect here.

A `Security & Access` tab reports session integrity (signed cookie and `obo_judge` state), the rate-limit policy, PSTN unlock and lock controls, the public browser session, client-observed audit events, and an enforced-endpoint matrix. The values come from real route responses and stored state; the tab does not invent a successful unlock or a durable limiter.

### Ending dossier

`/ending` is the post-Call-05 dossier. It reads `/api/session/summary` and labels the branch `YOUR ENDING` only when a branch was recorded and `endingDelivered` is true. Otherwise it shows a `PROJECTED` or `PREVIEW` state derived from the current trust and fact count. Evidence comes from real `memory_nodes`, the Call 05 duration comes from `call_state`, and the epilogue is the canonical text from `epilogueVoicemail()`. The page offers a `.txt` transcript and a labeled judge JSON dossier.

### System docs

`/docs` is a static, code-grounded architecture page. It lists the current routes, the TwiML template with environment labels, all six SQLite tables, the 2,000 ms LLM failover, TTS fallback through `/twiml/after`, the 7,200-character context cap (about 1,800 tokens, approximate), the manual 30-day turns and events purge with memory nodes retained, the real rate limits, and known gaps.

---

## Latency targets

From PRD section 6.4. These are engineering benchmarks, not a promise about every network path.

| Stage | Target p50 | Hard cap |
| --- | --- | --- |
| STT endpointing (Deepgram) | ~300 ms | - |
| LLM time to first token | ~350 ms | 2,000 ms, then fallback |
| TTS first byte (ElevenLabs Flash v2.5) | ~200 ms | 800 ms |
| **Total first audio to caller** | **~850 ms** | **1,500 ms p95** |

Every turn appends stage timestamps to `metrics.jsonl`; the Judge dashboard shows a rolling p50/p95 window.

---

## Failure behavior

| Failure | Recovery |
| --- | --- |
| WebSocket drop | Reconnect or `/twiml/after` reloads state from SQLite; Mira resumes in character. |
| Primary LLM slow (> 2 s) or error | In-character stalling line, retry on `gpt-4o-mini`. |
| ElevenLabs TTS error | Fail over to `ttsProvider="Google"` Neural2; the call continues. |
| Caller silent for 8 s | In-character nudge; a second 8 s silence ends the call warmly. |
| 6-minute call cap | Soft warning at 5:15, in-character sign-off and clean end at 6:00. |
| Unintelligible STT | One natural clarification, never a menu prompt. |

---

## Privacy

- **No audio is stored.** Not on disk, not in object storage, not at the provider.
- **Transcripts are eligible for 30-day deletion.** The purge script is manual and its schedule is not verified. Memory nodes are retained by default so the five-call arc remembers the caller.
- **No third-party analytics or tracking pixels.**
- **No accounts.** Browser sessions are isolated by a local UUID and a signed HttpOnly cookie; PSTN sessions by E.164 number. PSTN session inspection requires judge access.
- A short operator pre-roll discloses the AI experience and live transcript before Mira speaks.

---

## Cost model

| Item | Budget |
| --- | --- |
| Twilio promo credit | $25, requested before the Dec 23 - Jan 4 holiday freeze; expires Jan 25, 2027 17:00 PT |
| Real top-up | $20 plus card on file by Jan 24, 2027, so the app and number stay live through judging |
| Hosting | Railway Free is the primary no-credit-card host: 0.5 GB RAM and a 0.5 GB volume, sleeps after 5 to 10 minutes idle, a $5 monthly usage credit that stops the service when exhausted, no custom domain, and likely a US region. Northflank (0.5 vCPU / 1 GB, 1 GiB volume, always on) is the more reliable fallback when a card is available; Fly.io is the existing paid fallback. See `docs/DEPLOYMENT_RAILWAY.md`. |
| Voice | Google Neural2 during development; ElevenLabs Flash v2.5 for the demo and judging window, auto-fallback to Google at 85 percent of quota |
| LLM | tokenrouter DeepSeek V4.1 Flash is primary when `TOKENROUTER_API_KEY` is set; Gemini 3.5 Flash-Lite free tier is the next fallback. OpenAI `gpt-4o-mini` is an optional paid fallback; leave its key empty to avoid billing. `TOKENROUTER_THINKING=disabled` (the default) skips DeepSeek chain-of-thought for low voice latency; set it to `enabled` to use `TOKENROUTER_REASONING_EFFORT`. Free tier content may be used by Google to improve products; rate limits apply. |

**Anti-fraud guards:** a Twilio Console Usage Trigger at **$15** sends a webhook alert and auto-throttles TTS to Google Neural2. Browser callbacks are limited to 1/session/minute in Judge Mode and 1/hour publicly. PSTN outbound is limited to 1/number/hour, with a hard cap of 20 outbound callbacks per day. Calls are capped at 6 minutes. `/twiml/voice` and `/twiml/after` require a valid Twilio signature when `TWILIO_AUTH_TOKEN` is set, and `/twiml/voice` rejects any `To` outside the browser identities, `TWILIO_PHONE_NUMBER`, and the `TWILIO_ALLOWED_TO_PREFIXES` list. There is no global 50 calls/day cap in the current code. PSTN outbound callback requires `JUDGE_PIN` and geo permissions limited to US, CA, GB, AU, SG, ID. The token, simulate, reset, and judge unlock routes have in-memory per-IP plus session limits that return 429 and reset on restart; the limiter is not durable and there is no automated dependency audit in CI.

---

## Repository map

```text
.
|-- src/
|   |-- app/                 Next.js App Router routes
|   |-- components/          landing, call stage, ending dossier, PSTN modal, docs, dashboard, security tab
|   |-- content/             canonical offbyone-landing.en.json
|   |-- lib/                 types, config, db, schema.sql, state machine, telemetry, session-key, session-cookie, auth-guard, api-rate-limit, twilio-signature, twilio-allowlist, security-access, ending-view
|   `-- server/              relay.ts, llm.ts, extraction.ts, prompts.ts
|-- docs/
|   |-- PRD.md               canonical product requirements (v2.3)
|   |-- ARCHITECTURE.md      module contracts
|   |-- DECISIONS.md         decision log D1-D19 and open questions
|   `-- PROJECT_AUDIT.md     defects, priorities, definition of done
|-- data/                    SQLite database and metrics.jsonl at runtime
|-- off-by-one-brand-kit/    logo, icons, favicons, tokens, guidelines
|-- off-by-one-full-landing-kit/   section mockups, assets, React components
|-- off-by-one-hero-handoff/       hero-only historical handoff
|-- off-by-one-dashboard-kit/      Live Judge Dashboard handoff assets
|-- .env.example             every environment variable, no secrets
|-- LICENSE                  MIT
`-- package.json
```

The design kits, including the dashboard kit, are preserved as delivered. The app reads the canonical content JSON from `src/content/`; it does not import directly from the kit folders.

---

## License

MIT. See `LICENSE`.

---

## Submission notes

- The demo video is 2:50, public on YouTube, cold open on a live call, no intro logo and no background music.
- The PSTN number stays live through February 16, 2027.
- Transcript export is plain text (`.txt`) for the public product to match the no-audio privacy story. The Judge dashboard offers a labeled JSON artifact, and the ending dossier also offers a judge JSON dossier; both are developer artifacts, not the public transcript export.
- `docs/PRD.md` is the product source of truth; `docs/DECISIONS.md` records every deviation, including `flags_json` in the sessions table.

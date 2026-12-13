# Off by One

**A serialized voice fiction where a wrong number remembers you.** Five calls with Mira Halvorsen, one persistent memory graph, and three endings shaped by what you choose to tell her.

Mira is packing up her late father's house. She dialed one digit off. By Call 2 she is calling back on purpose, and by Call 5 the house, the friendship, and what she remembers about you depend on the conversation. This is not a chatbot on a phone line: chapter progression is enforced in server code, memory is extracted asynchronously between turns, and the character has an agenda, a live trust meter, and a reason to call you back.

Built for the Twilio Voice AI Hackathon, Track 2: The Voice-First NPC.

---

## Live demo

| Item | Value |
| --- | --- |
| Web app | `https://<your-domain>` - TODO: add deployed URL |
| Judge mode | `https://<your-domain>/judge` (old `/?judge=1` links redirect) |
| PSTN number | `+1 <your-twilio-number>` - TODO: add live number |
| Judge PIN | `JUDGE_PIN` - TODO: provide the PIN in the Devpost testing instructions |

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

Run `npm run dev` and `npm run relay` side by side in two terminals; run `npm test` and `npm run build` in a third. Then open `http://localhost:3000/` for the landing, `http://localhost:3000/call` to start a call, and `http://localhost:3000/judge` for the dashboard. With the default `SIMULATION_MODE=1`, this works with no Twilio, LLM, or TTS account.

### Relay smoke test

With `npm run relay` running in another terminal, exercise the Conversation Relay protocol end to end:

```bash
RELAY_PORT=8080 DATABASE_PATH=./data/off-by-one.db node scripts/smoke-relay.mjs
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

## What is real vs simulated

| Capability | Real in this repo | Simulated / unavailable without credentials |
| --- | --- | --- |
| Five-call arc, gates, trust, endings | Yes - deterministic server code | - |
| Memory graph and session isolation | Yes - SQLite with WAL | - |
| Judge dashboard, chapter seeding, reset | Yes - reads and writes the local graph | - |
| Browser voice call | Twilio Voice JS SDK when configured | In-process mock leg under `SIMULATION_MODE=1` |
| PSTN inbound number | Twilio number when provisioned | Not simulated |
| Outbound callback | Twilio REST call when configured | Scripted local callback in simulation |
| Mira dialogue | Gemini 2.5 Flash, GPT-4o-mini fallback | Scripted mock provider |
| Voice | ElevenLabs Flash v2.5, Google Neural2 fallback | Mock TTS |
| Latency telemetry | Measured stage timestamps | Synthetic samples through the same code path |

The v0.1 scaffold is still being completed. `docs/PROJECT_AUDIT.md` tracks every open defect and the definition of done.

---

## Routes

| Route | Method | Purpose |
| --- | --- | --- |
| `/` | GET | Switchboard Editorial landing page: public marketing entry. |
| `/call` | GET | Browser voice call experience using the Voice JS SDK. |
| `/judge` | GET | Live Judge Dashboard: transcript, memory graph, trust and gates, latency, projected branch, relay status. |
| `/about` | GET | Permanent redirect (308) to `/`. |
| `/?judge=1` | GET | Permanent redirect (308) to `/judge` for old links. |
| `/twiml/voice` | POST | Operator pre-roll, CC0 ringback, `<ConversationRelay>` handoff. |
| `/twiml/after` | POST | Failover `<Connect>` with `ttsProvider="Google"`. |
| `/api/twilio/token` | GET | Mints a Voice grant for `client:web_<uuid>`. Returns 501 without Twilio. |
| `/api/session/reset` | POST | Wipes one session and returns the fresh record. |
| `/api/session/transcript` | GET | Full plain text transcript for one session; 404 for unknown keys. |
| `/api/judge/session` | GET | Session, nodes, turns, gates, events, latency, runtime, callState. |
| `/api/judge/seed` | POST | Seeds chapter 1-5, including high/low trust variants. |
| `/api/judge/callback` | POST | Places the browser callback; PIN-gated for PSTN. |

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
               |  /api/judge/*, /api/session/reset
      Next.js UI
      /  /call  /judge
```

The spoken reply never waits for a memory write. The fast path streams tokens to Twilio; the sidecar extracts structured facts, applies the trust delta, checks the hard gate, and pushes an event to the Judge panel.

### Judge dashboard

`/judge` is a dedicated workspace for judges. It shows the live transcript, the SQLite memory graph, the trust meter and chapter gates, turn latency, the projected Call 5 branch, and relay status. The page polls `/api/judge/session` every 2.5 seconds and reads the local SQLite graph and `call_state` row for the current session. If no live session exists, every panel carries a visible SAMPLE badge instead of presenting placeholder numbers as live. Old `/?judge=1` links permanently redirect here.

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
- **Transcripts expire after 30 days.** A nightly purge deletes old `turns`.
- **No third-party analytics or tracking pixels.**
- **No accounts.** Browser sessions are isolated by a local UUID; PSTN sessions by E.164 number.
- A two-second operator pre-roll discloses the AI experience and live transcript before Mira speaks.

---

## Cost model

| Item | Budget |
| --- | --- |
| Twilio promo credit | $25, requested before the Dec 23 - Jan 4 holiday freeze; expires Jan 25, 2027 17:00 PT |
| Real top-up | $20 plus card on file by Jan 24, 2027, so the app and number stay live through judging |
| Hosting | One Fly.io or Railway instance with a persistent disk, about $5/month |
| Voice | Google Neural2 during development; ElevenLabs Flash v2.5 for the demo and judging window, auto-fallback to Google at 85 percent of quota |
| LLM | Gemini 2.5 Flash, pennies per hundred calls, with hard provider spending caps |

**Anti-fraud guards:** a Twilio Console Usage Trigger at **$15** sends a webhook alert and auto-throttles TTS to Google Neural2. Browser callbacks are limited to 1/session/minute in Judge Mode and 1/hour publicly. PSTN outbound is limited to 1/number/hour with a hard global cap of 20 per day. Calls are capped at 6 minutes; the global cap is 50 calls/day. PSTN outbound callback requires `JUDGE_PIN` and geo permissions limited to US, CA, GB, AU, SG, ID.

---

## Repository map

```text
.
|-- src/
|   |-- app/                 Next.js App Router routes
|   |-- components/          landing ports, CallExperience, JudgePanel
|   |-- content/             canonical offbyone-landing.en.json
|   |-- lib/                 types, config, db, schema.sql, state machine, telemetry
|   `-- server/              relay.ts, llm.ts, extraction.ts, prompts.ts
|-- docs/
|   |-- PRD.md               canonical product requirements (v2.3)
|   |-- ARCHITECTURE.md      module contracts
|   |-- DECISIONS.md         decision log D1-D13 and open questions
|   `-- PROJECT_AUDIT.md     defects, priorities, definition of done
|-- data/                    SQLite database and metrics.jsonl at runtime
|-- off-by-one-brand-kit/    logo, icons, favicons, tokens, guidelines
|-- off-by-one-full-landing-kit/   section mockups, assets, React components
|-- off-by-one-hero-handoff/       hero-only historical handoff
|-- .env.example             every environment variable, no secrets
|-- LICENSE                  MIT
`-- package.json
```

The three design kits are preserved as delivered. The app reads the canonical content JSON from `src/content/`; it does not import directly from the kit folders.

---

## License

MIT. See `LICENSE`.

---

## Submission notes

- The demo video is 2:50, public on YouTube, cold open on a live call, no intro logo and no background music.
- The PSTN number stays live through February 16, 2027.
- Transcript export is plain text (`.txt`) to match the no-audio privacy story.
- `docs/PRD.md` is the product source of truth; `docs/DECISIONS.md` records every deviation, including `flags_json` in the sessions table.

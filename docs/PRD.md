# PRD - Off by One

**Status:** v2.3 - Canonical build PRD (supersedes v2.2)
**Repository:** `off-by-one`
**Owner:** (Your Name / Handle)
**Track:** Track 2 - The Voice-First NPC
**Event:** Twilio Voice AI Hackathon (Devpost)
**Deadline:** 2027-01-25 17:00 PT (2027-01-26 08:00 GMT+7)
**Judging Window:** 2027-02-04 to 2027-02-16 PT (app & number stay live)
**Core Stack:** Twilio Conversation Relay + Voice JS SDK, Node.js/TypeScript, SQLite (WAL), runcomputer DeepSeek V4.1 Flash when configured (fallback: Gemini 3.5 Flash-Lite free tier, optional paid GPT-4o-mini), ElevenLabs Flash v2.5 (fallback: Google Neural2)
**License:** MIT

---

## 0. Changelog

**v2.3 (IA)** - Information architecture: `/` is the Switchboard landing, `/call` is the call experience, and `/judge` is the Live Judge Dashboard. `/about` permanently redirects to `/`, and `/?judge=1` permanently redirects to `/judge`. Requirements in sections 4 through 13 are unchanged.

**v2.3 (core pages addendum)** - Adds `/ending`, `/docs`, and the `#call-pstn` modal to the route and access-path map. `/call` is the immersive call stage with a text simulation fallback. The ending dossier labels delivered, projected, and not-delivered states. Fiction, gates, trust, and privacy requirements are unchanged.

**v2.2** completes sections 6.2 through 13 (the previous source file was truncated at 6.1), fixes formatting defects (Markdown autolinks inside the TwiML block, three stray code fences, a trailing chat artifact), and aligns the milestone and acceptance wording. No product decisions changed from v2.1.

---

## 1. One-Liner & Devpost Hook

**Tagline:** An off-by-one misdial on a smudged cardboard box, and a stranger who remembers everything you told her last time.

`Off by One` is a serialized, real-time voice fiction where the caller becomes an accidental confidant to a woman clearing out her late father's house. Five calls, one persistent memory graph, and three branching endings shaped by what you choose to share.

**Not a chatbot on a phone line.** The character has an agenda, a live memory graph, dynamic emotional pacing, and a reason to call *you* back.

---

## 2. Rubric Alignment

| Criterion | Concrete Evidence in Product & Demo |
| :--- | :--- |
| **Technological Implementation** *(Tie-breaker)* | Twilio Conversation Relay with mid-call dynamic config, decoupled low-latency streaming + async structured memory extraction, SQLite graph + deterministic state machine, Voice JS SDK browser incoming callback, TTS/LLM provider failover, and live p50/p95 telemetry. |
| **Design** | Turn-taking is the core mechanic: character-paced `interruptSensitivity`, natural barge-in recovery, 8-second silence prompts, in-character error recovery, and no menu-bot phrasing. |
| **Potential Impact** | Literal fulfillment of *"agents people actually want to talk back."* Outbound callback turns the NPC into the initiator; three distinct endings create replay value. |
| **Innovation / Idea** | Bridges a classic engineering off-by-one premise with persistent cross-call relationship memory where the caller is an accidental stranger, moving beyond static single-call NPCs and saturated noir/mystery tropes. |
| **Presentation** | 0:00 cold open on a live ringing phone answered on camera; live Judge Dashboard proving memory writes, barge-in, reconnect recovery, and split-screen branching endings under 2:50. |

---

## 3. Non-Goals (Scope Guardrails)

- **Single call leg only:** No `<Conference>`, no IVR menus, and no DTMF gameplay.
- **No speech-to-speech models:** Text-in/text-out via Conversation Relay gives deterministic control over state transitions, guardrails, and structured memory.
- **No raw audio DSP / custom EQ:** Intimate landline feel is achieved through close-mic ElevenLabs voice selection, delivery settings, and telephony bandwidth rather than Media Streams audio processing.
- **No user accounts or login walls:** Instant access via isolated browser session UUIDs or E.164 caller IDs.
- **No audio recording stored:** Transcript text only (30-day retention policy; the purge script is manual and its schedule is not verified).
- **Single submission:** No second hackathon project unless a teammate joins before 2026-12-19.

---

## 4. The Fiction & State Machine

### 4.1 Character Profile

- **Name:** Mira Halvorsen, 41, archivist.
- **Situation:** Alone in a cold coastal town, packing up her late father's house before deciding whether to sell it. Warm, dry, guarded, accidentally funny. Calling from his old kitchen landline.
- **Why she keeps calling you:**
  - *Call 1:* A classic off-by-one misdial. She reads a smudged number off a cardboard box in her father's handwriting, one digit off yours.
  - *Call 2 onward:* Deliberate redial. She admits she knows it is an off-by-one wrong number (*"You were just the first person all week who didn't ask what the house is worth."*).
- **Voice Decision (Locked):** Understated North American female (mid-30s to early 40s), close-mic, slight rasp, unhurried cadence. No podcast energy, no customer-service cheerfulness.

### 4.2 Anti-Break-Character Rules

- Does not volunteer "as an AI" inside the conversation (disclosure is handled cleanly in the short operator pre-roll before Mira answers).
- **"Are you a bot / AI?"**
  - Push 1: *"Depends who's asking."*
  - Push 2: *"I'm a very tired impression of a person."*
  - Push 3: Brief, grounded concession once, then returns to the scene and stays in character for the rest of that call.
- Does not explain her memory system. She simply recalls details naturally (*"You said you hated rainy Tuesdays, right?"*).
- Does not offer numbered options or assistant phrasing (*"How can I help you today?"* is disallowed).
- On technical hiccups, recovers in-character: *"Sorry, this old landline keeps cutting out. Say that again?"*

### 4.3 Five-Call Arc & Deterministic Transition Gates

The LLM improvises dialogue freely within a chapter, while **chapter progression is enforced in server code** rather than prompts alone.

| Call # | Chapter | Narrative Objective | Hard Transition Gate (Code-Enforced) | Trust Shift |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Suspicion** | Off-by-one wrong number; she softens enough to learn your first name | `caller_name != null` | 10 -> 25 |
| **2** | **Curiosity** | She calls *you* back on purpose; learns one concrete personal detail | `fact_count >= 1` | 25 -> 40 |
| **3** | **The Favor** | She reads a cryptic note from her father's desk and asks your honest take | `opinion_captured == true` | 40 -> 55 |
| **4** | **Trouble** | A buyer pressures her at the door; tempo spikes, high barge-in sensitivity | `calmed == true` OR `escalated == true` | 55 -> 80 / 35 |
| **5** | **Resolution** | Final decision shaped by accumulated `trust` + recalled `facts` | `ending_delivered == true` (Terminal) | Final |

**Branching Endings (Call 5):**
1. **High Trust (`trust >= 70` AND `fact_count >= 3`):** She keeps the house, references at least two verbatim facts you shared, and tells you she is finally taking her father's name off the mailbox.
2. **Low Trust (`trust < 40`):** She signs the sale papers flatly, polite and distant, closing the door on the friendship.
3. **Middle (`40 <= trust < 70` OR `fact_count < 3`):** She postpones the sale, unsure why, except that talking to a stranger made the house feel less empty.

**Post-Call 5 Behavior (Locked):** The series concludes cleanly. Redialing plays a brief in-character epilogue voicemail with a prompt on the web UI to click `Reset Memory` and explore another ending.

---

## 5. Memory Model & Multi-Judge Isolation

- **Storage:** SQLite (`better-sqlite3`, WAL mode) on a persistent volume.
- **Session Isolation Key:**
  - Browser calls: `client:web_<uuid>` generated per browser and persisted in `localStorage` to isolate concurrent judge sessions and callbacks.
  - Inbound PSTN calls: Caller E.164 phone number (`+1...`, `+62...`).
- **Graph Schema:**
  - `sessions`: `session_key`, `chapter` (1-5), `trust` (0-100, clamped), `caller_name`, `ending_branch`, `active_config_json`, `updated_at`.
  - `memory_nodes`: `id`, `session_key`, `kind` (`person` | `place` | `promise` | `contradiction` | `object`), `summary`, `verbatim`, `chapter`, `confidence`, `created_at`.
  - `turns`: `id`, `session_key`, `chapter`, `role` (`caller` | `mira`), `text`, `ttft_ms`, `tts_first_byte_ms`, `total_turn_ms`, `created_at` (30-day retention; manual purge script, schedule unverified).
- **Context Injection Budget:** System prompt + current chapter objective + all `person`/`promise`/`contradiction` nodes + last 12 verbatim turns. Hard cap: **1,800 input tokens**.

---

## 6. Technical Architecture

### 6.1 Call Flow & Pre-Roll TwiML

`POST /twiml/voice` returns a clean operator pre-roll + CC0 ringback tone before handing off to `<ConversationRelay>`, keeping Mira fully in-character while fulfilling transparency requirements:

```xml
<Response>
  <Say voice="Polly.Matthew-Neural">
    Off by One. AI voice experience. Live transcript enabled; no audio is stored.
  </Say>
  <Play>https://app.example.com/audio/ringback-cc0.mp3</Play>
  <Connect action="https://app.example.com/twiml/after">
    <ConversationRelay dtmfDetection="false" hints="Off by One,Mira,Halvorsen,archivist,landline" interruptSensitivity="{{CHAPTER_INTERRUPT_SENSITIVITY}}" speechModel="nova-3-general" transcriptionProvider="Deepgram" ttsProvider="{{TTS_PROVIDER}}" url="wss://app.example.com/ws?session={{SESSION_KEY}}&amp;tier={{VOICE_TIER}}" voice="{{MIRA_VOICE_ID}}" welcomeGreeting="{{CHAPTER_OPENING_LINE}}"/>
  </Connect>
</Response>
```

*Build-sprint verification note:* Verify exact optional attribute names (`echoPromptFiltering`, `applicationReconnect`, `speechTimeout`) against the live Twilio Conversation Relay schema during the Spine sprint (Dec 15-21; schema verification Dec 15-17) before enabling in production XML.

**True Provider Failover (`/twiml/after`):**

* If `<Connect>` exits with an error code or unexpected drop (`CallStatus` still `in-progress`), `/twiml/after` immediately returns a fallback `<Connect>` pointing to `/ws?fallback=1` with **`ttsProvider="Google"`** (switching away from ElevenLabs so a TTS outage recovers cleanly).

### 6.2 Decoupled Low-Latency Pipeline

To target sub-second latency, **memory writes run asynchronously and do not block spoken responses**:

1. **Fast Path (Streaming Speech - Blocking):**
   - Incoming `prompt` event from Conversation Relay triggers the primary LLM (`gemini-3.5-flash-lite`) with streaming enabled.
   - Tokens stream immediately over WebSocket (`{"type":"text", "token":"...", "last":false}`) to Twilio for rapid TTS playback.
   - If primary LLM fails or exceeds **2,000 ms TTFT**, the server falls back to a chapter-specific in-character stalling line + retry on backup LLM (`gpt-4o-mini`).

2. **Async Sidecar Path (State & Memory - Non-Blocking):**
   - Immediately after each turn finishes (or concurrently once utterance arrives), a lightweight structured-JSON extraction call runs in the background.
   - Extracts new `memory_nodes` (`person`, `place`, `promise`, `contradiction`, `object`).
   - Evaluates `trust_delta` (-15 to +15) with rationale.
   - Checks hard chapter transition gate.
   - Writes to SQLite and broadcasts live SSE/WebSocket events to the Judge Dashboard (`node_added`, `trust_updated`, `gate_passed`).

### 6.3 Mid-Call Dynamic Configuration (Emotional Pacing)

* **Calls 1-3:** `interruptSensitivity: "low"` (guarded, deliberate pacing).
* **Call 4 (Trouble):** Upon entering Call 4 (or when stress escalates mid-call), the server dynamically shifts pacing/interruption sensitivity to `"high"` and tightens LLM response length (1-2 short sentences max) so barge-ins feel urgent and reactive.
* **Call 5:** Restores `"low"` for an unhurried emotional resolution.
* Active config parameters are displayed live on the Judge Dashboard.

*(Stretch goal - only after passing the Jan 8 gate: add a secondary `<Language>` tag for dynamic multilingual switching if the caller speaks another language.)*

### 6.4 Latency Budget & Telemetry

*(Targets below represent engineering benchmarks; actual latency varies slightly with network routing and provider load.)*

| Stage | Target p50 | Hard Cap |
| --- | --- | --- |
| STT Endpointing (Deepgram) | ~300 ms | - |
| LLM Time-to-First-Token (Fast Path) | ~350 ms | 2,000 ms (triggers fallback) |
| TTS First Byte (ElevenLabs Flash v2.5) | ~200 ms | 800 ms |
| **Total First Audio to Caller** | **~850 ms** | **1,500 ms p95** |

Every turn logs stage timestamps to `metrics.jsonl` and streams rolling p50/p95 stats to the dashboard.

### 6.5 Failure Matrix

| Failure Mode | Deterministic Recovery Behavior |
| --- | --- |
| **WebSocket drop** | Reconnect / `/twiml/after` reloads session state from SQLite; Mira resumes in-character (*"Sorry, line cut out. What were you saying?"*). |
| **Primary LLM slow (> 2.0 s) or error** | Speaks cached in-character filler (*"Hold on, someone's at the gate, give me a second"*), retries on fallback LLM (`gpt-4o-mini`) only if its key is configured; otherwise uses the deterministic mock. |
| **ElevenLabs TTS error** | `/twiml/after` fails over to `ttsProvider="Google"` Neural2 voice; call continues uninterrupted. |
| **Caller silent for 8 s** | Server sends in-character nudge (*"Hello? You still there?"*). Second consecutive 8 s silence triggers a warm hang-up. |
| **6-minute call cap** | Soft wrap-up warning at 5:15; forced in-character sign-off and clean `end` message at 6:00. |
| **Unintelligible STT** | Single natural clarification (*"You broke up a bit, say that again?"*), without menu prompts. |

---

## 7. Judge Mode (`/judge`)

The public entry point `/` is the Switchboard Editorial landing page. The immersive call stage lives at `/call`. The judge workspace lives at `/judge`. `/about` permanently redirects to `/`, and `/?judge=1` permanently redirects to `/judge`, so older links keep working.

The product surfaces are:

* `/` - Switchboard landing.
* `/call` - immersive call stage: three-column layout, Twilio Voice SDK controller, text simulation fallback, live transcript, memories, trust, mute and end controls, `#call-pstn` modal, and an ending CTA.
* `/ending` - post-Call-05 dossier.
* `/docs` - static system architecture page.
* `/judge` - Live Judge Dashboard.

The call stage polls `/api/session/live` for transcript and state. If Twilio is not configured or the voice leg fails, the same page exposes a text simulation that drives the same session state machine. The `#call-pstn` modal reads `GET /api/twilio/pstn` and shows an honest `provisioned` or `unprovisioned` state; it never shows a fake number or QR code.

The ending dossier reads the stored session. It labels the branch `YOUR ENDING` only when an ending branch was recorded and `endingDelivered` is true. Otherwise it shows a `PROJECTED` or `PREVIEW` branch derived from the current trust and fact count. If Call 05 ended without a branch, the dossier states that no ending was delivered. Evidence comes from real `memory_nodes`; there is no five-call history table.

The dashboard shows:

* **5-Call Stepper (1-5):** Read-only chapter progress with Arrow/Home/End focus movement and `aria-current="step"`. It does not seed a session; chapter seeding remains available through `POST /api/judge/seed`.
* **`Trigger Callback`:** Places a real Twilio incoming call to the browser (`client:web_<uuid>`) immediately. Register the browser in `/call` for the same session first. A configured `JUDGE_PIN` is verified server-side; the public rate window applies when no PIN is configured.
* **Live Telemetry Panels:** Real-time memory graph nodes popping in as spoken, Trust Meter (0-100), Active Chapter & Gate Status, Dynamic Config State, and rolling p50/p95 latency. Reconnect testing is done through the relay integration test or a manual drop; the new read-only dashboard does not expose a Simulate WS Drop control.
* **`Reset Memory`:** Wipes the current session's SQLite graph and restarts at Call 1.
* **Live Telemetry Panels:** Real-time memory graph nodes popping in as spoken, Trust Meter (0-100), Active Chapter & Gate Status, Dynamic Config State, and rolling p50/p95 latency.
* **`Export JSON`:** Downloads a labeled judge session artifact. The canonical public text export remains the ending dossier's `.txt` download.

---

## 8. Access Paths & Anti-Fraud Hardening

| Access Path | Priority | Cost & Security Model |
| --- | --- | --- |
| **Browser Call + Browser Incoming Callback (`Voice JS SDK`)** | **Primary** | Low-cost WebRTC leg (a small fraction of PSTN cost; avoids international carrier fees, carrier spam filters, and personal phone number entry). Isolated per browser UUID. |
| **Permanent Twilio PSTN Inbound Number** | **Required by Rules** | Kept live through Feb 16, 2027. Included directly in Devpost submission form. |
| **Optional PSTN Outbound Callback** | **PIN-Gated Only** | Protected by `JUDGE_PIN` (provided in Devpost testing instructions) to mitigate toll fraud. Restricted via Twilio Geo Permissions to US, CA, GB, AU, SG, ID. |

The call stage exposes the phone access path through the `#call-pstn` modal. It reads `GET /api/twilio/pstn` and reports `provisioned` with the real number or `unprovisioned` with no number and no QR code.

**Session access.** The browser leg uses a signed HttpOnly `obo_session` cookie (HMAC-SHA256) issued by `POST /api/session/bootstrap` and bound to `client:web_<uuid>`. Browser session reads and writes require it. PSTN E.164 keys are rejected with `403` unless a judge unlocks the HttpOnly `obo_judge` cookie through `POST /api/judge/unlock` with `JUDGE_ACCESS_KEY` (falling back to `JUDGE_PIN`); a valid `x-judge-pin` header also counts as judge access for scripts, and `POST /api/judge/lock` clears the cookie. There is no login wall: a browser receives its cookie automatically.

**Mandatory Anti-Fraud Guards:**

* Rate limits: Browser callback max 1/session/min in Judge Mode (1/hour public); PSTN outbound max 1/number/hour; hard cap of **20 outbound callbacks/day total** across browser and PSTN.
* API rate limits: `/api/twilio/token` 20/min, `/api/simulate/turn` 30/min, `/api/session/reset` 10/min, `/api/judge/unlock` 5/min, keyed by IP and, when present, the signed session. A breach returns `429` with `{ "error": "RATE_LIMITED", "retryAfterSeconds": <n> }` and `Retry-After`. The limiter is in-memory per Next process, resets on restart, and is not shared with the relay; it is a speed bump, not the durable callback ledger.
* TwiML webhook authenticity: `/twiml/voice` and `/twiml/after` validate the Twilio `X-Twilio-Signature` (HMAC-SHA1 over the full URL plus POST params sorted by name) when `TWILIO_AUTH_TOKEN` is configured, and return `403` with no session on a missing or invalid signature. Validation is skipped only when no auth token is set, or when `TWILIO_VALIDATE_SIGNATURE=0` is set deliberately.
* TwiML `To` allowlist: `/twiml/voice` accepts `client:web_` browser identities, the configured `TWILIO_PHONE_NUMBER`, and E.164 prefixes from `TWILIO_ALLOWED_TO_PREFIXES` (default `+1,+44,+61,+65,+62`, mapping to US/CA, GB, AU, SG, ID). Any other `To` gets a short spoken rejection and hangup, with no session and no ConversationRelay.
* Call duration hard cap: **6 minutes** per call. The global **50 calls/day** cap remains planned and is not implemented in code.
* Twilio Console **Usage Trigger** set at **$15** (webhook alert + auto-throttle to Google Neural2 fallback).
* No secrets committed to repo (enforced via `.env.example` + pre-commit secret scan).

---

## 9. Ops, Credits & Post-Promo Continuity

| Item | Plan & Budget |
| --- | --- |
| **Twilio Promo Credit** | $25 (request Dec 12, before Dec 23-Jan 4 holiday freeze; expires **Jan 25, 2027 17:00 PT**). |
| **Post-Promo Real Top-Up** | **$20 real balance + card on file by Jan 24, 2027** so the app and number remain live throughout judging (**Feb 4-16, 2027**). |
| **Voice TTS Cost Control** | Google Neural2 during dev/iteration; ElevenLabs Flash v2.5 enabled for Demo Video + Judge Mode / active judging window (monitor character quota; auto-fallback to Google if quota hits 85%). |
| **LLM Cost** | runcomputer DeepSeek V4.1 Flash when its key is set; Gemini 3.5 Flash-Lite free tier as fallback. Optional paid GPT-4o-mini only if an OpenAI key is set. Free tier content may be used by Google to improve products; rate limits apply. |
| **Hosting** | Railway Free as the primary no-credit-card host (0.5 GB RAM and a 0.5 GB volume, sleeps after 5 to 10 minutes idle, a $5 monthly usage credit that stops the service when exhausted, no custom domain, likely US region; tested at 512 MB with a 275 MB simulation only). Northflank Sandbox (0.5 vCPU / 1 GB, 1 GiB volume, always on) is the more reliable fallback when a card is available; Fly.io is the paid fallback. |

---

## 10. Privacy, Legal & Repo Standards

* **Privacy:** No audio files saved on disk or cloud. Text transcripts are eligible for 30-day deletion; the purge script is manual and its schedule is not verified. Memory nodes are retained by default. No third-party tracking/analytics.
* **Consent:** Clear one-line disclosure below the browser Call button + short operator pre-roll (*"Off by One. AI voice experience. Live transcript enabled; no audio is stored."*) before Mira connects.
* **Copyright Hygiene:** No background music; ringback tone is CC0 or synthesized locally.
* **Repo Standards (Stage 1 Pass/Fail Gate):**
  * `LICENSE` (MIT) committed on Day 1 and verified visible in GitHub's top **About** panel.
  * All materials in English across code, commits, UI, README, video, and Devpost description.
  * `README.md` written for time-pressed judges: 1-line pitch, live demo link + phone number + `JUDGE_PIN`, 45-second local quickstart, architecture diagram, **What Is Real vs. Simulated**, latency table, failure matrix, cost breakdown, and privacy note.

---

## 11. Demo Video Storyboard (2:50 - Public YouTube)

*Production rules: No intro logo, no background music, no "Hi my name is...", 16:9 frame showing real phone + Judge Dashboard side-by-side, clean criterion captions.*

| Timestamp | Visual & Audio Beat | Rubric Caption |
| --- | --- | --- |
| **0:00-0:14** | **Cold Open.** Phone ringing in hand at 0:00; tap Answer at 0:02; short pre-roll (*"Off by One. AI voice experience..."*) finishes; Mira picks up immediately: *"Wait, is this Mark? No, I'm one digit off again, haven't I..."* Judge Dashboard live in frame. | `Live Twilio Call` |
| **0:14-0:35** | **Call 1.** Natural exchange; caller gives first name. `caller_name` node pops onto the live graph; Trust ticks 10 -> 25. Call ends. | `State Machine + Memory Graph` |
| **0:35-1:05** | **Browser Callback (Call 2).** The browser rings immediately with an incoming Twilio call from Mira. She opens referencing the caller's name and earlier detail verbatim. | `Outbound Callback + Cross-Call Memory` |
| **1:05-1:38** | **Call 4 Stress Test.** Jump to Call 4 (`interruptSensitivity: high` flashes on dashboard). **Deliberate barge-in** mid-sentence; Mira stops cleanly within ~400 ms and adapts. Brief 8-second silence; Mira checks *"You still there?"* | `Dynamic Config + Barge-In` |
| **1:38-1:55** | **Resilience.** Trigger WS drop mid-call; connection recovers via SQLite session state; Mira resumes in-character (*"Sorry, terrible line"*). | `Graceful Error Recovery` |
| **1:55-2:32** | **Branching Endings (Split Screen).** Call 5 with High Trust + 3 facts (keeps house) side-by-side with Call 5 after `Reset Memory` / Low Trust (sells house). Same chapter, different outcome. | `Branching Narrative on Memory` |
| **2:32-2:50** | **Architecture & Metrics Still.** Clean diagram (Twilio Conversation Relay <-> Fast-Path LLM + Async Memory Sidecar <-> SQLite) with real p50/p95 latency readout. | `Architecture & p95 Latency` |

---

## 12. Milestones & Decision Gate

| Date | Deliverable |
| --- | --- |
| **Dec 12** | Register on Devpost, **request $25 Twilio promo code**, create public GitHub repo `off-by-one` with MIT `LICENSE` + `.env.example` + this `PRD.md`. |
| **Dec 15-21** | **Spine Sprint:** Node/TS server, verified Conversation Relay TwiML, Voice JS SDK browser client with UUID isolation, SQLite schema, fast-path LLM + async sidecar working end-to-end for Call 1. |
| **Dec 22-Jan 4** | Write & tune all 5 chapters, 3 endings, anti-break-character responses, and pre-seeded Judge Mode fixtures. |
| **Jan 5-Jan 11** | Build Judge Dashboard UI, browser callback trigger, failover recovery, anti-fraud caps, and latency logging. |
| **Jan 8 (Hard Gate)** | **Go/No-Go Check:** 10 consecutive clean calls (interim gate; the submission bar is 20 consecutive clean calls, see section 13), p95 < 1.5 s, stable error handling. If failing, freeze features and harden core rather than adding stretch goals. |
| **Jan 12-18** | Record video (3 takes per beat, pick cleanest), finalize architecture diagram & Judge-ready README. |
| **Jan 19-22** | Submit early on Devpost (avoid last-minute upload issues). |
| **Jan 24** | **Top up $20 real Twilio balance**; verify inbound PSTN + browser callback from an external device. |
| **Feb 4-16** | Monitor logs/balance daily during judging; stay active in Twilio Discord. |

---

## 13. Acceptance Criteria (Definition of Done)

* [ ] 20 consecutive test calls with no unrecovered crashes (submission bar; the Jan 8 interim gate is 10 consecutive clean calls).
* [ ] Measured p95 first-audio latency under 1,500 ms across 20 calls.
* [ ] All 3 Call 5 endings verified reachable and clearly distinct.
* [ ] Two concurrent browser sessions maintain isolated memory graphs and callbacks.
* [ ] Barge-in yields within ~400 ms on 3 consecutive tests in Call 4.
* [ ] Mid-call disconnect recovers without wiping SQLite session state.
* [ ] PSTN outbound callback rejects requests without `JUDGE_PIN`; rate limits enforced.
* [ ] Browser session reads and resets without the signed `obo_session` cookie return `401`; PSTN session reads without judge unlock return `403`; a burst past a configured API window returns `429` with `Retry-After`.
* [ ] No audio files stored on disk; transcript export works.
* [ ] Fresh `git clone` runs first local call in under 60 seconds following `README.md`.
* [ ] No leaked secrets in `git log`; MIT license badge visible on GitHub About panel.

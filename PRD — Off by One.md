# PRD — Off by One

**Status:** v2.1 — Locked for Build
**Repository:** `off-by-one`
**Owner:** (Your Name / Handle)
**Track:** Track 2 — The Voice-First NPC
**Event:** Twilio Voice AI Hackathon (Devpost)
**Deadline:** 2027-01-25 17:00 PT (2027-01-26 08:00 GMT+7)
**Judging Window:** 2027-02-04 to 2027-02-16 PT (app & number stay live)
**Core Stack:** Twilio Conversation Relay + Voice JS SDK, Node.js/TypeScript, SQLite (WAL), Gemini 2.5 Flash (fallback: GPT-4o-mini), ElevenLabs Flash v2.5 (fallback: Google Neural2)
**License:** MIT

---

## 1. One-Liner & Devpost Hook

**Tagline:** An off-by-one misdial on a smudged cardboard box—and a stranger who remembers everything you told her last time.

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
- **No audio recording stored:** Transcript text only (auto-purged on a 30-day TTL).
- **Single submission:** No second hackathon project unless a teammate joins before 2026-12-19.

---

## 4. The Fiction & State Machine

### 4.1 Character Profile

- **Name:** Mira Halvorsen, 41, archivist.
- **Situation:** Alone in a cold coastal town, packing up her late father's house before deciding whether to sell it. Warm, dry, guarded, accidentally funny. Calling from his old kitchen landline.
- **Why she keeps calling you:**
  - *Call 1:* A classic off-by-one misdial—she reads a smudged number off a cardboard box in her father's handwriting, one digit off yours.
  - *Call 2 onward:* Deliberate redial—she admits she knows it is an off-by-one wrong number (*"You were just the first person all week who didn't ask what the house is worth."*).
- **Voice Decision (Locked):** Understated North American female (mid-30s to early 40s), close-mic, slight rasp, unhurried cadence. No podcast energy, no customer-service cheerfulness.

### 4.2 Anti-Break-Character Rules

- Does not volunteer "as an AI" inside the conversation (disclosure is handled cleanly in the 2-second operator pre-roll before Mira answers).
- **"Are you a bot / AI?"**
  - Push 1: *"Depends who's asking."*
  - Push 2: *"I'm a very tired impression of a person."*
  - Push 3: Brief, grounded concession once, then returns to the scene and stays in character for the rest of that call.
- Does not explain her memory system—she simply recalls details naturally (*"You said you hated rainy Tuesdays, right?"*).
- Does not offer numbered options or assistant phrasing (*"How can I help you today?"* is disallowed).
- On technical hiccups, recovers in-character: *"Sorry—this old landline keeps cutting out. Say that again?"*

### 4.3 Five-Call Arc & Deterministic Transition Gates

The LLM improvises dialogue freely within a chapter, while **chapter progression is enforced in server code** rather than prompts alone.

| Call # | Chapter | Narrative Objective | Hard Transition Gate (Code-Enforced) | Trust Shift |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Suspicion** | Off-by-one wrong number; she softens enough to learn your first name | `caller_name != null` | 10 → 25 |
| **2** | **Curiosity** | She calls *you* back on purpose; learns one concrete personal detail | `fact_count >= 1` | 25 → 40 |
| **3** | **The Favor** | She reads a cryptic note from her father's desk and asks your honest take | `opinion_captured == true` | 40 → 55 |
| **4** | **Trouble** | A buyer pressures her at the door; tempo spikes, high barge-in sensitivity | `calmed == true` OR `escalated == true` | 55 → 80 / 35 |
| **5** | **Resolution** | Final decision shaped by accumulated `trust` + recalled `facts` | `ending_delivered == true` (Terminal) | Final |

**Branching Endings (Call 5):**
1. **High Trust (`trust >= 70` AND `fact_count >= 3`):** She keeps the house, references at least two verbatim facts you shared, and tells you she is finally taking her father's name off the mailbox.
2. **Low Trust (`trust < 40`):** She signs the sale papers flatly, polite and distant, closing the door on the friendship.
3. **Middle (`40 <= trust < 70` OR `fact_count < 3`):** She postpones the sale—unsure why, except that talking to a stranger made the house feel less empty.

**Post-Call 5 Behavior (Locked):** The series concludes cleanly. Redialing plays a brief in-character epilogue voicemail with a prompt on the web UI to click `Reset Memory` and explore another ending.

---

## 5. Memory Model & Multi-Judge Isolation

- **Storage:** SQLite (`better-sqlite3`, WAL mode) on a persistent volume.
- **Session Isolation Key:**
  - Browser calls: `client:web_<uuid>` generated per browser and persisted in `localStorage` to isolate concurrent judge sessions and callbacks.
  - Inbound PSTN calls: Caller E.164 phone number (`+1...`, `+62...`).
- **Graph Schema:**
  - `sessions`: `session_key`, `chapter` (1–5), `trust` (0–100, clamped), `caller_name`, `ending_branch`, `active_config_json`, `updated_at`.
  - `memory_nodes`: `id`, `session_key`, `kind` (`person` | `place` | `promise` | `contradiction` | `object`), `summary`, `verbatim`, `chapter`, `confidence`, `created_at`.
  - `turns`: `id`, `session_key`, `chapter`, `role` (`caller` | `mira`), `text`, `ttft_ms`, `tts_first_byte_ms`, `total_turn_ms`, `created_at` (30-day TTL nightly purge).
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
  <Play>[https://app.example.com/audio/ringback-cc0.mp3](https://app.example.com/audio/ringback-cc0.mp3)</Play>
  <Connect action="[https://app.example.com/twiml/after](https://app.example.com/twiml/after)">
    <ConversationRelay dtmfDetection="false" hints="Off by One,Mira,Halvorsen,archivist,landline" interruptSensitivity="{{CHAPTER_INTERRUPT_SENSITIVITY}}" speechModel="nova-3-general" transcriptionProvider="Deepgram" ttsProvider="{{TTS_PROVIDER}}" url="wss://[app.example.com/ws?session=](https://app.example.com/ws?session=){{SESSION_KEY}}&amp;tier={{VOICE_TIER}}" voice="{{MIRA_VOICE_ID}}" welcomeGreeting="{{CHAPTER_OPENING_LINE}}"/>
  </Connect>
</Response>
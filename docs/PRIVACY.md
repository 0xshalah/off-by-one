# Privacy Note - Off by One

**Status:** Judge-facing draft, v0.1
**Last updated:** 2026-12-12
**Owner:** `<privacy-contact@example.com>`
**Applies to:** the public demo at `https://<app-domain>` and the PSTN number
`+1 <number>`

This note is written in plain language for judges and callers. It states what the
app stores, what it never stores, how long text is kept, and how to delete a
session. It also states which promises are implemented today and which still
need deployment verification. Do not publish an unconditional retention claim
until the deployed purge schedule is verified.

---

## 1. The short version

Off by One is a voice fiction. Mira is an AI character. The app stores the text
of the conversation so she can remember you on the next call. It does **not**
store audio. It does **not** use third-party analytics, advertising, or tracking
pixels. You can delete your session at any time with the Reset Memory button.

The call starts with a short operator disclosure:

> Off by One. AI voice experience. Live transcript enabled; no audio is stored.

If you do not want a text transcript stored, hang up during the disclosure. An
empty session row may be created when the call connects, but no conversation text
is written until speech is transcribed.

---

## 2. What is stored

| Data | Example | Why | Where |
| --- | --- | --- | --- |
| Session key | `client:web_<uuid>` for a browser, `+1...` for a phone | Keeps each caller's story separate | SQLite `sessions.session_key` |
| Chapter | 1 to 5 | Knows where the story is | `sessions.chapter` |
| Trust | 0 to 100 | Shapes how Mira responds and which ending plays | `sessions.trust` |
| Caller first name | `Alex` | Lets Mira remember and use the name | `sessions.caller_name` |
| Ending branch | `high_trust`, `middle`, `low_trust` | Records which ending was delivered | `sessions.ending_branch` |
| Gate state | name captured, fact count, opinion captured, calmed or escalated | Server-side story progression | `sessions.flags_json` |
| Active config | interrupt sensitivity, voice tier, sentence limit | Reproduces the call settings | `sessions.active_config_json` |
| Memory nodes | `Sister Dana lives in Tacoma`, plus the caller's exact words, kind, chapter, confidence | Lets Mira recall specific details | `memory_nodes` |
| Turns | each caller line and each Mira line, as text | Transcript and context for the next reply | `turns` |
| Timestamps | created and updated times | Ordering, retention, debugging | all tables |
| Latency metrics | time to first token, total turn time, per turn | Performance dashboard | `metrics.jsonl` and `turns` |
| Judge events | gate passed, trust updated, chapter advanced, call capped | Live dashboard and audit | `judge_events` |

The transcript is text only. A line is stored only after speech-to-text returns
text. The app does not write an audio file, a waveform, a recording URL, or a
base64 audio blob.

### 2.1 What the caller says about other people

Mira may remember a first name, a place, a promise, a contradiction, or an object
that the caller mentions. The extraction rules in `docs/CHARACTER_BIBLE.md`
section 7 forbid storing full names of third parties, phone numbers, email
addresses, street addresses, financial details, medical details, immigration
status, criminal history, or sexual history. If the caller asks Mira not to
remember something, she must honor it and no node is created.

This is a product rule enforced in the prompt and the extraction schema. It is
not a perfect filter. A caller should avoid sharing sensitive information with
any AI voice experience.

---

## 3. What is never stored

| Not stored | Detail |
| --- | --- |
| Audio | No recordings, no raw media, no voicemail files, no audio in the database or object storage. |
| Raw provider payloads | The app stores its own extracted text fields, not the full Deepgram, ElevenLabs, Gemini, or Twilio response bodies. |
| Third-party analytics | No Google Analytics, no Plausible, no PostHog, no Meta pixel, no session replay, no advertising identifiers. |
| Cookies beyond the local session key | The browser stores `obo.sessionKey` in `localStorage`. No auth cookie, no tracking cookie, no fingerprint. |
| Passwords or accounts | There are no user accounts on the public demo. |
| IP addresses and user agents in the app database | The app does not write them. The hosting proxy may keep short-lived access logs; see section 5. |

### 3.1 A note about Twilio and the providers

Audio has to travel through providers to make a phone call:

- Twilio carries the call and the Conversation Relay WebSocket.
- Deepgram turns speech into text.
- ElevenLabs or Google turns text into speech.
- Gemini or OpenAI generates the reply text.

Those providers process the audio or text in real time under their own terms and
privacy policies. Off by One does not record the audio and does not ask Twilio to
record the call. Twilio may keep call detail records (time, duration, from, to)
as part of running the service. That is separate from the app's transcript.

**Console check before submission:** confirm that call recording is disabled on
the Twilio number and the TwiML App. Do not enable `<Record>` in the TwiML. A
recording would break the "no audio stored" promise even if the app never writes
the file.

If you require that no provider processes the audio at all, do not call the
number. There is no on-device-only mode for a live phone call.

---

## 4. Retention and deletion

### 4.1 The policy

The 30 day text retention rule applies to:

- `turns` (caller and Mira lines)
- `judge_events` (story events and dashboard events)

`memory_nodes` are different. They are the cross-call memory graph: a person, a
place, a promise, a contradiction, or an object that Mira uses to remember you in
Calls 2 through 5. They contain a short summary and the caller's exact words.
They are **kept while the session exists** so the five-call arc does not lose its
memory mid-story. The operator can opt into expiring them with
`--include-memory-nodes`, but that trades the story for a stricter retention
posture.

`sessions` (chapter, trust, name, ending) and `outbound_calls` (the rate-limit and
fraud ledger) are kept. `metrics.jsonl` contains latency samples and session keys,
not transcript text; rotate it on the same 30 day window.

### 4.2 Implementation status

**Implemented as a script; the deployed schedule is not verified yet.** The purge
logic is in `src/lib/maintenance.ts`, the CLI is
`scripts/purge-old-data.ts`, and it has unit tests. It deletes expired `turns`
and `judge_events` in one transaction and keeps `memory_nodes` unless you pass
`--include-memory-nodes`.

The deployed host still needs a scheduled job. `docs/MAINTENANCE.md` section 4
gives the Fly scheduled-machine command for a daily 04:00 UTC purge, after a
03:30 UTC backup. Until that machine is created and observed running:

- Do not say "all transcripts expire automatically" without qualification.
- Say "turns and events are purged after 30 days by a maintenance job; the
  deployed schedule is being verified."
- Use `Reset Memory` for an immediate deletion request.

Before submission, run the dry run and one real purge on a copy, then verify the
deployed schedule and its first run. The dry run and real command are in
`docs/OPERATIONS.md` section 5.9.

### 4.3 Backups

A backup is a copy of the database and therefore contains the same text. Backups
must be access-controlled and deleted under the backup retention policy (7 newest
by default; see `docs/OPERATIONS.md` section 4). Do not put a database backup in a
public bucket or a public repository.

### 4.4 Logs

Container logs may contain a session key and a Twilio call SID. The relay
currently prints the full session key, which for a PSTN caller is a phone number.
Log redaction is planned (show only a prefix and the last four characters). Logs
should be kept for no more than 14 days and should never contain turn text.

---

## 5. How to reset or delete your data

### 5.1 Browser session

1. Open `https://<app-domain>/judge`.
2. In the Judge dashboard, press **Reset Memory**.
3. Confirm the chapter returns to 1 and trust returns to 10.

The button calls `POST /api/session/reset` with the current session key.

### 5.2 API

```bash
curl -X POST https://<app-domain>/api/session/reset \
  -H "content-type: application/json" \
  -d '{"sessionKey":"client:web_<uuid>"}'
```

A successful response is `{ "ok": true, "session": { ... } }`.

Reset deletes the session row, its memory nodes, its turns, and its judge events
for that key only. It does not affect another browser or another phone number. It
does not delete provider-side records that Twilio or another provider keeps under
its own policy.

### 5.3 Phone session

The session key is the caller's E.164 number. To request deletion, email
`<privacy-contact@example.com>` with the number you called from and the
approximate time. Because there are no accounts, the operator will delete the
matching session manually until a self-service phone reset exists.

Do not post a phone number in a public issue. Use email.

### 5.4 Export

The ending dossier offers **Download transcript (.txt)**, which downloads the full text of the current session from `GET /api/session/transcript`. It never includes audio. The export header states that no audio was stored. The Judge dashboard offers a labeled **Export JSON** artifact, and the ending dossier offers a judge JSON dossier from `GET /api/session/dossier`; both are developer artifacts, not the public transcript export.

---

## 6. Isolation between callers

- A browser gets a random `client:web_<uuid>` stored in `localStorage`. A
  different browser profile gets a different UUID.
- A phone call is keyed by the caller's E.164 number.
- Every database query is scoped to one session key. There is no global feed of
  one caller's memory into another caller's prompt.
- A browser session and a phone session are different by design. Calling from a
  phone and then opening the browser will not continue the same story unless a
  linking feature is added. That is a limitation, not a leak.

The submission test plan includes two concurrent browser sessions with separate
graphs and callbacks. Ask the operator for the test evidence if you are reviewing
the security claim.

---

## 7. What judges may see

The Judge Dashboard shows the current session's:

- chapter and trust
- memory nodes as they are written
- gate status
- active config
- recent turns
- latency samples
- event feed

It does not show another session's data, and it does not show audio. If you are
recording a demo, blur the session key and any phone number. A session key is a
bearer-like identifier: anyone who has it can read that session's text through
the judge endpoint.

The PIN field is not stored. It is held in the page's memory and sent as a
request header only when you press the callback button.

---

## 8. Contact

Privacy questions, deletion requests, and security reports:

- Email: `<privacy-contact@example.com>`
- Subject line for deletion: `Off by One deletion request`
- Response target: within 7 days during the hackathon, best effort

Do not include a full transcript or a phone number in a public Devpost comment.
Use email.

---

## 9. Plain-language summary for the Devpost page

> Off by One stores the text of your call so Mira can remember you next time. It
> does not store audio, and it does not use analytics or advertising trackers.
> Browser sessions are isolated by a random local ID; phone sessions by the
> number you called from. Press Reset Memory to delete your session. Turns and
> events are purged after 30 days by a maintenance script; memory notes are kept
> for the five-call story. The deployed purge schedule is being verified before
> judging. Questions: `<privacy-contact@example.com>`.

If the deployed schedule is not verified by submission, use:

> Text is kept until you press Reset Memory or ask the operator to delete it.
> A 30 day purge script exists and can be run on request.

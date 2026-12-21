# Devpost Submission Checklist - Off by One

**Status:** Submission plan, v0.1
**Last updated:** 2026-12-13
**Event:** Twilio Voice AI Hackathon
**Track:** Track 2 - The Voice-First NPC
**Deadline:** 2027-01-25 17:00 PT (2027-01-26 08:00 GMT+7)
**Judging window:** 2027-02-04 to 2027-02-16 PT
**Target submit date:** 2027-01-19
**Buffer:** 2027-01-25 17:00 PT hard stop

The submission is not done when the form is submitted. The app and the PSTN
number must stay live and working through **2027-02-16**.

---

## 1. Required Devpost fields

Fill every field. A missing field can reject the entry before a judge ever calls.

| Field | Required value | Where to get it | Status |
| --- | --- | --- | --- |
| Project name | `Off by One` | This document | ready |
| Tagline | `An off-by-one misdial on a smudged cardboard box, and a stranger who remembers everything you told her last time.` | PRD section 1 | ready |
| Track | `Track 2 - The Voice-First NPC` | PRD header | ready |
| Built with | See section 1.1 | `package.json`, architecture | ready |
| Repository URL | `https://github.com/<owner>/off-by-one` | GitHub, public, MIT | placeholder |
| Video URL | `https://youtu.be/<video-id>` | Public YouTube, 2:50 or less | placeholder |
| Live app URL | `https://<app-domain>` | Deployment | placeholder |
| Judge mode URL | `https://<app-domain>/judge` | Deployment | placeholder |
| Ending dossier URL | `https://<app-domain>/ending?session=<session-key>` | `/ending` after Call 05 | placeholder |
| System docs URL | `https://<app-domain>/docs` | Static `/docs` page | ready |
| PSTN number | `+1 <number>` in E.164 or readable form | Twilio Console | placeholder |
| Judge PIN | `<judge-pin>` | Hosting secret `JUDGE_PIN` | placeholder |
| Testing instructions | See section 2 | This document | draft ready |
| Description fields (labels vary) | See section 3 | This document | draft ready |
| "What is real vs simulated" | See section 4 | This document | required |
| Team members (if requested) | `<name>` and `<email>` | Devpost account | placeholder |
| Country / eligibility (if requested) | `<country>` | Devpost profile | check rules |
| Code of conduct / terms | Accepted | Devpost form | required |

### 1.1 "Built with" tags

Twilio submission gate: a trial account cannot run Conversation Relay. Request
the $25 promo code, redeem it in Billing, and upgrade the account before the
first live call. Do not wait until the Dec 23 to Jan 4 holiday freeze.

Use the tags that match the shipped code. Do not tag a tool that is not in the
build.

Required:

- Next.js
- React
- TypeScript
- Node.js
- Twilio
- Twilio Conversation Relay
- Twilio Voice JS SDK
- Deepgram
- ElevenLabs
- Google Cloud TTS
- Gemini
- OpenAI
- SQLite
- Tailwind CSS
- Caddy
- Railway Free (no card, 0.5 GB volume); Northflank fallback
- Docker

Optional only if true at submission:

- GitHub Actions (CI)
- Playwright (if the E2E tests ship)
- Vitest

Do not tag: Kubernetes, Redis, PostgreSQL, a vector database, a framework that is
not used, or a provider that is only a fallback and never configured. Judges
notice mismatch between tags and the repo.

---

## 2. Testing instructions (paste into Devpost)

Keep this short and literal. Judges should not have to read the README to start.

```text
Off by One is a live voice experience. Two ways to try it:

1. Browser (recommended, no phone number needed)
Open https://<app-domain>/call in Chrome or Edge on desktop.
Allow microphone access. Press "Pick Up". You are in a live Twilio WebRTC call
with Mira. Open https://<app-domain>/judge in a second tab for the dashboard:
memory graph, trust, chapter, and latency in real time. Old /?judge=1 links
redirect to /judge.

After Call 05, open https://<app-domain>/ending?session=<session-key> for the
ending dossier. The branch is labeled YOUR ENDING only when an ending was
delivered; otherwise it shows PROJECTED or PREVIEW. The dossier links to a .txt
transcript and a labeled judge JSON dossier.

Open https://<app-domain>/docs for the static system architecture.

2. Phone
Call +1 <number>. You will hear a short operator disclosure, then Mira answers.
No audio is stored. Standard call rates may apply.
The in-app "Call by Phone" control opens a modal backed by /api/twilio/pstn. If
the line is not provisioned at testing time, the modal says so and shows no
number and no QR.

Judge controls:
- Enter the PIN <judge-pin> in the Judge dashboard before using the callback.
  When JUDGE_PIN is set, the callback rejects a missing or wrong PIN.
- "Trigger Callback" calls the browser back. Wait at least 60 seconds between
  attempts.
- The judge seed API can jump to any chapter and to the high-trust or low-trust
  Call 5 preset; the current dashboard does not expose a seed button.
- "Reset Memory" starts the current browser session over at Call 1.
- "Export JSON" downloads the dashboard session artifact. The ending dossier
  offers the canonical `.txt` transcript.
- The "Security & Access" tab shows session integrity, the rate-limit policy, the
  PSTN unlock and lock controls, client-observed audit events, and an
  enforced-endpoint matrix. Use it to confirm the access layer, not just the call.

Session access:
- A browser gets a signed session cookie automatically. There is no login and no
  account. If a session read returns 401, reload /call and try again.
- A PSTN session is not readable with a browser cookie. Unlock it with
  POST /api/judge/unlock and the judge key <judge-key>; without that, the session
  read returns 403.
- API bursts return 429 with a Retry-After header. Wait and retry.
- The TwiML webhooks validate the Twilio signature when the auth token is set. An
  unsigned POST returns 403 and creates no session. A browser call to a
  destination outside the allowlist hears a short rejection and is hung up.

Known limits at submission:
- The dashboard "Export JSON" is a judge artifact. The ending dossier's
  "Download transcript (.txt)" is the canonical text export; it never includes
  audio.
- The dashboard's "Trigger Callback" calls the browser. A PSTN outbound callback
  is available through the callback API with mode "pstn", not through the
  dashboard UI.
- The callback rings immediately; a five-second scheduled delay is not
  implemented.

If the app is unreachable, the deployment is being restarted. Try again in two
minutes or use the repository quickstart with SIMULATION_MODE=1.
```

Rules:

- The PIN goes in the Devpost testing instructions, never in the public README,
  never in a screenshot, never in the video.
- Do not put the PIN in a URL. The browser stores it only in the form field.
- If the number changes, update the testing instructions and the README before
  the deadline. After the deadline, update only if the number is broken.
- Include the browser requirement. The Voice SDK needs a secure origin and
  microphone permission. Safari on iOS can work but is not the primary target;
  say Chrome or Edge on desktop.
- Do not promise a feature that is not working on submission day.

---

## 3. Copy blocks

### 3.1 Short description (about 60 words)

> Off by One is a serialized voice fiction where a wrong number remembers you.
> Mira Halvorsen is clearing out her late father's house when she misdials your
> number. By the second call she is calling back on purpose. Five calls, one
> persistent memory graph, and three endings shaped by what you choose to tell
> her. Built with Twilio Conversation Relay and a live Judge Dashboard.

### 3.2 Long description (draft)

> **A wrong number that remembers.**
>
> Off by One is a five-call serialized voice fiction built for Track 2. Mira
> Halvorsen, 41, is packing up her late father's house in a cold coastal town. She
> reads a smudged phone number off a cardboard box and dials one digit wrong. You
> answer.
>
> By Call 2 she is calling back on purpose. She remembers your name, the sister
> you mentioned, the fact you hate rainy Tuesdays. By Call 5 the house, the
> friendship, and what she remembers depend on what you told her.
>
> **Not a chatbot on a phone line.**
>
> - Chapter progression is enforced in server code, not by the prompt. The model
>   improvises inside a chapter; the server owns the gates, trust, and endings.
> - Memory extraction runs asynchronously after each turn, so the spoken reply
>   never waits for a database write.
> - The NPC initiates: a real Twilio callback rings your browser for Call 2.
> - Call 4 changes pacing to high interrupt sensitivity, so barge-in feels urgent.
> - Call 5 branches three ways based on accumulated trust and recalled facts.
> - A Judge Dashboard shows the graph, trust meter, active config, gates, and
>   measured turn latency live.
>
> **How it is built.**
>
> Twilio Conversation Relay handles speech in and out. Deepgram transcribes,
> ElevenLabs speaks, Google Neural2 is the voice fallback. Gemini 3.5 Flash-Lite
> streams the reply, with GPT-4o-mini as an optional paid LLM fallback. SQLite stores the
> session, memory nodes, turns, and events on a persistent volume. A single Caddy
> container serves the Next.js app and the relay on one origin.
>
> **Privacy.**
>
> No audio is stored. Transcripts are text only, and the retention policy is
> documented in `docs/PRIVACY.md` with its implementation status. No third-party
> analytics. Browser sessions are isolated by a local UUID; PSTN sessions by the
> caller's number. Reset Memory deletes the current session.
>
> **What is real.**
>
> The live call, the state machine, the SQLite graph, the callback, the endings,
> and the Judge Dashboard are real. The repository also runs without credentials
> in simulation mode for local review. The Devpost testing instructions label
> which path you are on.

Adjust every claim to the shipped build on submission day. If the deployed
purge schedule or a latency measurement is not verified, remove or qualify the
claim.

---

## 4. What is real vs simulated (required honesty block)

Paste a version of this into the Devpost description or the README. It protects
credibility and matches `README.md`.

| Capability | Real at submission | Simulated or unavailable |
| --- | --- | --- |
| Five-call arc, gates, trust, endings | Yes, deterministic server code | - |
| Memory graph and session isolation | Yes, SQLite with WAL | - |
| Session access | Signed HttpOnly `obo_session`, PSTN judge unlock, 401/403/429 contract | In-memory limiter resets on restart; no login wall |
| TwiML hardening | Signature check returns 403; `To` allowlist returns a spoken rejection with no session | Skipped only when no `TWILIO_AUTH_TOKEN` is configured |
| Judge dashboard and reset | Yes | - |
| Chapter seeding | `POST /api/judge/seed`; API only, no dashboard button | - |
| Call stage | Real Twilio Voice SDK controller and `/api/session/live` polling | Text simulation fallback under `SIMULATION_MODE=1` or when Twilio is unconfigured |
| Browser voice call | Twilio Voice JS SDK when configured | Text simulation fallback when the voice leg is unavailable |
| Transcript | SQLite turns polled by `/api/session/live` every 2 seconds | Text simulation writes the same turns through `/api/simulate/turn` |
| Ending dossier | Real session data, real memory evidence, real Call 05 duration | `PROJECTED` or `PREVIEW` branch when no ending was delivered |
| PSTN line status | `/api/twilio/pstn` reports provisioned or unprovisioned | Unprovisioned until a number is configured; no fake number or QR |
| PSTN inbound number | `+1 <number>` when provisioned | Not simulated; unprovisioned until configured |
| Browser callback | Twilio REST call when configured | Scripted local callback in simulation |
| PSTN outbound callback | Twilio REST call when configured, via `mode: "pstn"` and a destination; requires `JUDGE_PIN`; API only, no dashboard field | Not simulated |
| Mira dialogue | tokenrouter DeepSeek V4.1 Flash with Gemini 3.5 Flash-Lite fallback and optional GPT-4o-mini | Scripted mock provider when unconfigured |
| Voice | ElevenLabs Flash v2.5 with Google Neural2 fallback | Mock TTS |
| Latency | Measured `totalTurnMs` samples | Synthetic samples in simulation |
| First-audio p95 | `<measured / not measured>` | Do not claim 1,500 ms unless measured |
| Transcript export | Text only, full session | - |
| Judge JSON dossier | JSON attachment from `/api/session/dossier`; labeled developer artifact | - |
| 30-day purge | Script implemented for turns and events; deployed schedule unverified; memory nodes kept by default | State the real policy |

The judge may open the repo and run `SIMULATION_MODE=1`. That is a feature, not a
confession. Label it clearly and never present a simulated call as a live one.

---

## 5. Submission order and dates

Do these in order. The dates are the plan, not a suggestion.

| Step | Date | Action | Evidence |
| --- | --- | --- | --- |
| 1 | 2026-12-12 | Register on Devpost. Request the $25 Twilio promo before the Dec 23 to Jan 4 freeze. | Registration email, promo reference |
| 2 | 2026-12-12 | Public GitHub repo with MIT `LICENSE`, `.env.example`, PRD, README. | Repo URL, About panel |
| 3 | 2027-01-08 | Hard gate: 10 consecutive clean calls, p95 under target, no unrecovered crash. If fail, freeze features. | Test log |
| 4 | 2027-01-12 to 2027-01-18 | Record the video, three takes per beat, pick the cleanest. | Raw files, final MP4 |
| 5 | 2027-01-18 | Final repo pass: no secrets, license visible, README has real URL, number, PIN policy. | `gitleaks`, About screenshot |
| 6 | 2027-01-19 | Create the Devpost draft, fill every field, upload the video, submit. | Devpost confirmation |
| 7 | 2027-01-19 to 2027-01-22 | Buffer for fixes. Do not change the app URL or number unless broken. | Change log |
| 8 | 2027-01-24 | Top up $20 real Twilio balance. Verify the number and the browser callback from an external device. | Billing screenshot, call SID |
| 9 | 2027-01-25 17:00 PT | Hard deadline. If any edit is still open, submit by 2027-01-24 noon PT. | Timestamped confirmation |
| 10 | 2027-02-03 | Pre-judging readiness pass from `docs/OPERATIONS.md` section 9. | Checklist |
| 11 | 2027-02-04 to 2027-02-16 | Monitor daily: health, balance, errors, p95, DB size, outbound counters. | Daily log |
| 12 | 2027-02-17 or later | Earliest shutdown. Keep the number and app live through Feb 16. | Calendar |

### 5.1 Why submit on Jan 19

- Devpost uploads can fail under load on the final day.
- A submitted project can usually be edited until the deadline; an unsubmitted
  draft cannot be judged.
- The Jan 19 to Jan 25 buffer is for real defects, not polish.
- The Jan 24 top-up is separate from submission. Do not wait until Jan 25.

### 5.2 What to freeze after submission

- App URL and PSTN number. A changed number invalidates the judge instructions.
- Judge PIN, unless it leaks. If it leaks, rotate and update the testing
  instructions immediately.
- Repo URL. Do not rename the repository.
- Video URL. Do not replace the video with a different cut after the deadline
  unless the original is broken.

---

## 6. Final pass/fail checklist mapped to PRD section 13

Mark every row pass or fail with evidence. Do not submit with an unexplained fail
in a row that the Devpost description claims.

| # | PRD acceptance criterion | How to verify | Evidence | Status |
| --- | --- | --- | --- | --- |
| 1 | 20 consecutive test calls with no unrecovered crashes (submission bar; 10 is the Jan 8 interim gate) | Run 20 calls across PSTN and browser, log each result | Call log with SIDs and outcomes | not yet run |
| 2 | Measured p95 first-audio latency under 1,500 ms across 20 calls | Measure first audio, not just `totalTurnMs`; record the metric definition | Telemetry export and method note | not yet measured |
| 3 | All 3 Call 5 endings reachable and clearly distinct | Seed high, middle, low; play each; export transcripts | Three transcripts and three clips | not yet verified |
| 4 | Two concurrent browser sessions keep isolated graphs and callbacks | Two profiles, simultaneous calls, compare panels | Screenshot and node counts per session | not yet verified |
| 5 | Barge-in yields within about 400 ms on 3 consecutive Call 4 tests | Stopwatch on raw audio, 3 takes | Three timings and clips | not yet measured |
| 6 | Mid-call disconnect recovers without wiping SQLite session state | Drop the socket, reconnect, compare trust and nodes | Before and after panel screenshots, call SID | blocked: no drop trigger, resume line planned |
| 7 | PSTN outbound callback rejects requests without `JUDGE_PIN`; rate limits enforced | Curl `mode:"pstn"` without PIN, wrong PIN, correct PIN; restart and retry; check `outbound_calls` | HTTP status matrix and persistence proof | implemented: PIN required for PSTN, SQLite caps; dashboard UI pending; `x-judge-mode` header needs review |
| 8 | No audio files stored on disk; transcript export works | `find /data -type f`; download the full export; inspect | File listing and `.txt` sample | export works for the full session; purge script exists, schedule unverified |
| 9 | Fresh `git clone` runs a first local call in under 60 seconds following README | New machine or clean directory, time the quickstart | Screen recording and timing | not yet verified |
| 10 | No leaked secrets in `git log`; MIT license badge visible on GitHub About | `gitleaks`, repo About panel | Scan output and screenshot | scan planned, license present |

### 6.1 Additional repo standards (PRD section 10)

| # | Standard | Verify | Status |
| --- | --- | --- | --- |
| R1 | `LICENSE` is MIT and visible in the GitHub About panel | Open the repo in a logged-out window | present, panel not verified |
| R2 | All materials are English: code, commits, UI, README, video, Devpost | Read the repo and watch the video | in progress |
| R3 | README has a one-line pitch, live link, phone number, PIN policy, 45-second quickstart, architecture, real vs simulated, latency table, failure matrix, cost, privacy | Read it top to bottom | draft exists, real URLs are placeholders |
| R4 | `.env.example` documents every variable and contains no secrets | Diff against `src/lib/config.ts` | present, fallback voice not documented |
| R5 | No em dashes or en dashes in source, content, or docs | `grep -R` for the characters | verify before submit |
| R6 | No audio recording enabled in Twilio | Console recording settings and TwiML review | not yet verified |

### 6.2 Security access test steps

Run these against the deployed build and record the HTTP status and timestamp for
each. Do not record a pass without the response headers.

```bash
BASE=https://<app-domain>
KEY=client:web_<uuid>
PSTN=%2B1XXXXXXXXXX
```

| # | Test | Command or step | Expected | Status |
| --- | --- | --- | --- | --- |
| A1 | Missing session cookie | `curl -i "$BASE/api/session/live?key=$KEY"` | `401`; no session JSON | not yet run |
| A2 | PSTN key with a browser cookie | Save the `obo_session` cookie from `/call` (devtools Application tab) or from `POST /api/session/bootstrap` into `cookies.txt`, then `curl -i -b cookies.txt "$BASE/api/session/live?key=$PSTN"` | `403`; no PSTN data | not yet run |
| A3 | Wrong judge key | `curl -i -X POST "$BASE/api/judge/unlock" -H "content-type: application/json" -d '{"key":"wrong"}'` | `403`; no `obo_judge` cookie | not yet run |
| A4 | Valid judge unlock | Repeat A3 with the real `<judge-key>` and `-c judge.txt` | `200` and `Set-Cookie: obo_judge` with HttpOnly | not yet run |
| A5 | PSTN read after unlock | Use a PSTN key that already has a session, then `curl -i -b judge.txt "$BASE/api/session/live?key=$PSTN"` | `200` with the PSTN session payload; a key that never called returns 404, not 403 | not yet run |
| A6 | Lock clears access | `curl -i -b judge.txt -X POST "$BASE/api/judge/lock"`, then repeat A5 | `200` for lock; A5 returns `403` again | not yet run |
| A7 | Burst returns 429 | Send 31 valid `/api/simulate/turn` requests in one minute with a browser cookie | The request after 30 returns `429`, `{error:"RATE_LIMITED", retryAfterSeconds}`, and `Retry-After` | not yet run |
| A8 | Rate limit resets on restart | Hit A7, restart the Next process, repeat | Requests are accepted again; this documents the in-memory limitation | not yet run |
| A9 | Unsigned TwiML 403 | With `TWILIO_AUTH_TOKEN` set, `curl -i -X POST "$BASE/twiml/voice" -d "From=client:web_test&To=+1XXXXXXXXXX"` and repeat on `/twiml/after` | `403`; no session row; no TwiML | not yet run |
| A10 | Signed TwiML allowed | Place a real browser or PSTN call through the TwiML App | A valid signature reaches the route, Mira answers, and a session is created | not yet run |
| A11 | Disallowed To rejected | With a valid signature, send `To=+999...` from a route test or a Twilio test call | TwiML with a short `<Say>` and `<Hangup>`; no session and no ConversationRelay | not yet run |
| A12 | Judge Security tab | Open `/judge`, select `Security & Access`; unlock and lock a PSTN session from the tab | Session integrity, rate-limit policy, audit events, and the endpoint matrix reflect the real responses; no invented success | not yet run |
| A13 | PSTN unlock from the tab | Enter the judge key in the tab, then lock it | `200` and `obo_judge` set; the PSTN read works; lock clears it and the read returns `403` again | not yet run |

Notes:

- Encode `+` as `%2B` in a query string. An unencoded `+` is read as a space.
- A browser cookie jar comes from `POST /api/session/bootstrap`, not from the
  judge unlock. Keep the two jars separate so the test proves the PSTN gate.
- The limiter is in-memory and per Next process. A restart clearing it is the
  expected behavior, not a failed test.
- An unsigned `/twiml/voice` curl returns 403 on a deployment with
  `TWILIO_AUTH_TOKEN` set. That is a pass for A9, not a broken route. Use a real
  Twilio call for the signed path, or a route test with a known auth token.
- If any status differs, fix the code or downgrade the Devpost wording. Do not
  describe the layer as durable, global, or a login wall.

---

## 7. Common rejection risks

| Risk | Why it rejects or hurts | Prevention | Owner |
| --- | --- | --- | --- |
| Missing MIT license, or not visible in About | Stage 1 pass/fail gate | `LICENSE` at root, GitHub detects MIT, check logged-out About | Repo lead |
| Missing or dead PSTN number | Rules require a live number; judges cannot test the phone path | Provision early, top up by Jan 24, test from two carriers | Telephony lead |
| Private repository or broken link | Judges cannot inspect the code | Public repo, logged-out check, link from Devpost | Repo lead |
| Non-English materials | Rules and PRD require English | Review commits, UI, README, video captions, Devpost | Owner |
| Secrets in the repo | Disqualification and account risk | `gitleaks`, `.env.example` only, rotate if found | Security lead |
| Video over 2:50, private, or unlisted | PRD requires a public 2:50 video; judges may not watch | Trim to 2:46, upload Public, test logged out | Video lead |
| Video shows simulation as a live call | Credibility and rubric failure | Live takes only; label simulation if shown | Video lead |
| No live call in the video | The core rubric item is a live voice call | Cold open on a ringing phone; keep the pre-roll | Video lead |
| Missing PIN or testing instructions | Judges cannot use the callback | Paste section 2, keep the PIN out of the repo | Owner |
| App down during judging | Judges score what they can reach | Daily checks, backups, frozen deploys | Ops lead |
| Wrong track | Entry is judged in the wrong category | Select Track 2 explicitly | Owner |
| Claims not reproducible | p95, 20 calls, failover, endings | Measure, label the metric, disclose gaps | Owner |
| Music or unlicensed assets | Copyright complaint | No music, CC0 ringback only, licensed voice | Video lead |
| Celebrity voice clone | Platform and legal risk | Use a licensed ElevenLabs voice, not a celebrity | Voice lead |
| Number changed after submission | Instructions go stale | Freeze the number, update only if broken | Telephony lead |
| Judge PIN in the public README | Toll fraud and leaked access | PIN only in Devpost testing instructions | Owner |
| 30-day retention claimed but schedule unverified | Privacy misrepresentation | Verify the scheduled purge, or state the real retention and that memory notes are kept | App lead |
| Transcript endpoint error or truncation | Judge sees an error or a partial file | Test the full export before submit | App lead |
| Health endpoint claimed but absent | Ops claim is false | Ship W1-4 or remove the claim | App lead |
| No English captions on the video | Accessibility and comprehension | Upload a subtitle track | Video lead |

---

## 8. Submission-day runbook

### 8.1 Two hours before

- [ ] Open `/call` logged out. Press Pick Up. Confirm a live call.
- [ ] Open `/ending` after a seeded Call 5 and confirm the branch label matches the delivered state.
- [ ] Open `/docs` and confirm no `app.example.com` or `{{}}` placeholders appear.
- [ ] Open the `#call-pstn` modal and confirm it reports the real provisioned or unprovisioned state with no fake number or QR.
- [ ] Call the PSTN number from a phone that is not on the project Wi-Fi.
- [ ] Trigger the browser callback with the PIN.
- [ ] Confirm the video URL plays logged out, unmuted, and under 2:50.
- [ ] Confirm the repo is public, MIT is detected, and the README links work.
- [ ] Confirm the Devpost form has every field from section 1.
- [ ] Confirm the PIN in the form matches the deployed `JUDGE_PIN`.
- [ ] Confirm the number in the form matches `TWILIO_PHONE_NUMBER`.
- [ ] Check Twilio balance and the $15 trigger.
- [ ] Close every tab that shows a secret.

### 8.2 Submit

1. Save the draft.
2. Preview the public page as a logged-out user.
3. Submit.
4. Capture the confirmation email and the submission timestamp.
5. Open the submitted page in a private window and verify the video, links, and
   testing instructions.
6. Do not edit anything for 30 minutes unless a field is wrong.

### 8.3 After submit

- [ ] Record the submission time and a screenshot in `<evidence-folder>`.
- [ ] Keep the app and number live through 2027-02-16.
- [ ] Monitor daily using `docs/OPERATIONS.md` section 2.
- [ ] Respond to Devpost messages and judge emails within 24 hours.
- [ ] If a SEV1 happens, fix it and post a short note only if the judge-facing
      instructions need to change.
- [ ] Do not rename the repo, rotate the PIN, or change the number without
      updating the submission.

---

## 9. Post-judging shutdown

Do not do this before 2027-02-17.

1. Export the SQLite database and `metrics.jsonl`.
2. Export the final transcripts used in the demo.
3. Revoke the Twilio API key and auth token.
4. Release the number only after results are posted and any follow-up is done.
5. Stop the paid instance.
6. Archive the repo tag `v1.0-submission`.
7. Write a short retro in `docs/` if the project continues.

---

## 10. Open items that block submission

These must be closed or disclosed in the Devpost description before 2027-01-25.

| Item | Blocks | Close by | Owner |
| --- | --- | --- | --- |
| Live Twilio number and deployed URL | Everything | 2027-01-08 | Telephony / deploy |
| Real call verified end to end | The core rubric claim | 2027-01-08 | App lead |
| Browser callback verified | Call 2 and the demo | 2027-01-08 | App lead |
| 20-call stability run | Acceptance criterion 1 | 2027-01-18 | QA lead |
| Measured first-audio p95 | Acceptance criterion 2 and the latency claim | 2027-01-18 | App lead |
| Three endings verified | Acceptance criterion 3 and the split screen | 2027-01-18 | Narrative lead |
| Two-session isolation proof | Acceptance criterion 4 | 2027-01-18 | QA lead |
| Barge-in timing | Acceptance criterion 5 and the demo caption | 2027-01-18 | QA lead |
| Reconnect recovery | Acceptance criterion 6 and demo Beat 5 | 2027-01-18, or disclose | App lead |
| PSTN outbound with PIN and persistent limits | Acceptance criterion 7 | 2027-01-18: verify without PIN, with PIN, after restart | App lead |
| Browser token destination allowlist and TwiML signature | Security claim and toll-fraud risk | 2027-01-18: run A9-A11; confirm the allowed prefixes match the console geo list | Security lead |
| Security access layer verified | Access-control claim (401, 403, 429) | 2027-01-18: run 6.2 A1-A7 on the deployed build | App lead |
| 30-day purge schedule | Privacy claim | 2027-01-18: run dry run, real purge, verify schedule | App lead |
| Full transcript export | Judge export claim | 2027-01-18, verify full session | App lead |
| Secret scan | Repo standard | 2027-01-18 | Security lead |
| Video recorded and public | Submission field | 2027-01-19 | Video lead |
| Devpost fields and PIN | Submission | 2027-01-19 | Owner |
| $20 top-up and external test | Judging continuity | 2027-01-24 | Telephony lead |

A disclosure is acceptable. A false claim is not.

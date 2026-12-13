# Demo Video Script - Off by One

**Status:** Production plan, v0.1
**Last updated:** 2026-12-12
**Target length:** 2:50 maximum. Aim for 2:46 to leave margin.
**Format:** 16:9, 1920x1080, 30 or 60 fps, public YouTube, English captions.
**Source of truth:** `docs/PRD.md` section 11 and the acceptance criteria in
section 13.

This is a shot-by-shot plan, not a marketing script. Every beat maps to a rubric
criterion, states what must be true in the running app, and names an honest
fallback. If a feature is not working, cut the beat or relabel it. Never stage a
fake call, fake error, or fake latency number.

---

## 1. Non-negotiable production rules

1. No intro logo, no title card, no animated brand sting.
2. No background music. The only audio is the call, the room, and the caller.
3. No "Hi, my name is" or founder introduction. The first frame is a ringing
   phone.
4. No stock footage, no AI-generated b-roll, no fake UI.
5. 16:9 frame. Show the real phone and the Judge Dashboard together whenever the
   claim depends on both.
6. The phone is real. The call is live. The dashboard is the running app, not a
   mockup.
7. Captions are short, factual, and use ASCII hyphens only. No em dashes or en
   dashes.
8. Do not show a PIN, a full session key, a personal phone number, a notification,
   an email address, or a real caller's name without permission.
9. Label Judge Mode setup honestly. If a beat starts from a seeded chapter,
   caption it `Judge Mode: seed Call 4` or `Judge Mode: seed Call 5`.
10. Do not claim a latency number, a failover, or a recovery that you did not
    observe in the take you ship.
11. Keep the total at or under 2:50. YouTube will not care, but the judging
    instructions will.
12. Upload as Public (the PRD says public), with English captions. Do not use
    age restriction.

---

## 2. The honest rig (read this before planning shots)

There are two ways to make a call, and they do not share memory:

- Browser: session key `client:web_<uuid>`, stored in the browser's
  `localStorage` under `obo.sessionKey`.
- PSTN: session key is the caller's E.164 number.

The session key decides continuity:

- Browser calls use `client:web_<uuid>`, stored in `localStorage` as
  `obo.sessionKey`.
- A PSTN caller who dials the number is keyed by their E.164 number.
- A PSTN outbound callback can be given any session key in the request, including
  a browser UUID. That is how a real phone call and a laptop dashboard can share
  one graph.

A PSTN caller who dials the number and a browser callback therefore cannot be the
same session. Do not shoot Call 1 on a phone dialing the number and Call 2 in a
browser and expect Mira to remember the caller. Use the callback rigs in 2.3 or
2.1 instead.

### 2.1 Recommended rig: phone browser plus laptop dashboard, same session

1. On the phone, open `https://<app-domain>/call` in the browser. The call UI
   shows the session key, for example `client:web_<uuid>`. Old `/?judge=1`
   links permanently redirect to `/judge`.
2. On the laptop, open `https://<app-domain>/judge`. In the browser devtools
   console, run:

```js
localStorage.setItem("obo.sessionKey", "client:web_<uuid>");
location.reload();
```

Use the exact key from the phone. Both devices now read and write the same
session. This is a manual production step, not a product feature. It is one way
to show a real phone and a laptop dashboard on the same memory graph; 2.3 is the
other, using a PSTN callback with the browser session key.

3. Do not grant microphone permission to the laptop browser, or close the call
   tab there. The laptop is the dashboard only. Answer the call on the phone.
4. Blur or crop the session key in every frame. It is a bearer-like identifier.
5. To stage Call 1 as an **incoming** ring on the phone browser, open the session
   at chapter 1 and press Trigger Callback once from the laptop dashboard. The
   callback represents Mira dialing you. This consumes the once-per-minute
   callback allowance, so read section 2.4 before planning Call 2. Do not dial
   the Twilio number from the phone for Call 1: that produces an outgoing leg
   and a different opening shot, and if the phone uses the carrier PSTN path,
   the session key becomes the E.164 number and the browser callback in Call 2
   will not share memory.

If the callback rings both devices, ignore the laptop and answer the phone. Close
duplicate tabs before recording.

### 2.2 If you use the laptop for the call

Two tabs in the same browser profile share `localStorage` and therefore the same
session. Tab A is the call UI, Tab B is `/judge`. This is simpler and more
reliable, but the phone is then a prop, not the device carrying the call. Do not
claim "real phone call" if the audio comes from the laptop.

### 2.3 PSTN path: modal status is honest until provisioned

The call stage has a `Call by Phone` control. It opens the `#call-pstn` modal, which calls `GET /api/twilio/pstn` and shows one of two states:

- `PSTN NUMBER CONFIGURED` with the E.164 number and a readable display form.
  This means a number is present in config and env, not that the line was
  verified live.
- `PSTN LINE NOT PROVISIONED YET` with no number and no QR code.

Do not record a phone number or QR unless the modal actually shows one. If the number is provisioned, dial it from the phone and open `/judge?session=<E.164>` on the laptop to follow that session. If it is not provisioned, do not fake a PSTN ring. Use the browser callback rig in 2.1 and caption the phone as a prop.

A PSTN outbound callback is still API-only. `POST /api/judge/callback` supports `mode: "pstn"` and a destination, and the callback passes `?session=<sessionKey>` to `/twiml/voice`. That is how a provisioned phone call can share the browser session key with the laptop dashboard. Place it with curl and the PIN header:

```bash
curl -X POST https://<app-domain>/api/judge/callback \
  -H "content-type: application/json" \
  -H "x-judge-pin: <judge-pin>" \
  -d '{"sessionKey":"client:web_<uuid>","mode":"pstn","to":"+1XXXXXXXXXX"}'
```

The phone rings. Answer it. The dashboard, opened on the laptop with the same `client:web_<uuid>` in `localStorage`, shows the same session and chapter 1.

Requirements: `JUDGE_PIN` configured, the destination in an allowed geo region, the Twilio balance funded, and the PSTN number provisioned. The call consumes the same once-per-minute session allowance as a browser callback, so read section 2.4 before planning Call 2.

If the PSTN callback fails, fall back to the browser callback rig in 2.1. Do not fake a PSTN ring by calling the phone from another phone.

### 2.4 Rate-limit conflict between Call 1 and Call 2

The callback route allows 1 call per session per 60 seconds in Judge Mode. The PRD
storyboard wants Call 1 to end and Call 2 to ring at 0:35, which is inside that
window. If Call 1 was itself started by a callback, including a PSTN callback
that uses the browser session key, the Call 2 callback returns `429
rate_limited`.

Pick one honest solution:

1. **Start Call 1 as an outgoing browser call** from the phone (press Pick Up,
   dial the project number through the Voice SDK). No callback is consumed, so
   Call 2 is the first callback and rings immediately. The cold open is then a
   dialing or connecting shot, not a ringing phone.
2. **Start Call 1 with a callback, then wait 60 seconds before Call 2.** Record
   the two calls separately and cut the wait in the edit. Do not caption it
   "five seconds later"; the story is days apart, so a time cut is honest.
3. **Change the Judge Mode limit deliberately** to 1 per 5 seconds for the demo,
   document the change, and do not claim the original 1 per minute guard. This
   weakens the anti-fraud story and is not recommended for judging.

Do not disable the limit and imply it was enforced. A judge who reads the code
will see the mismatch.

---

## 3. Shot-by-shot plan

### Beat 1: 0:00 to 0:14, cold open

| Field | Detail |
| --- | --- |
| Visual | Tight shot of a phone already ringing in hand. No logo, no title, no fade from black. At 0:02, thumb taps Answer. The laptop dashboard is visible in the background or lower third, already live. |
| Audio | Real ringback from the phone. The short operator pre-roll: `Off by One. AI voice experience. Live transcript enabled; no audio is stored.` Then Mira: `Wait. You are not Martin from the probate office, are you?` |
| On-screen caption | `LIVE TWILIO CALL` then `REAL RELAY / NO SIMULATION`. Add `REAL NUMBER` only if the leg is actually PSTN. |
| Judge criterion | Technological Implementation (tie-breaker), Presentation |
| What must be true | A real Twilio leg is connected. The relay log shows `setup session=`. The dashboard is on the same session as the call. The pre-roll is audible before Mira. |
| Fallback if the live call fails | Stop and retake. Do not substitute simulation footage, a recorded voice memo, or a phone call to yourself. A demo without a live call fails the core criterion. If Twilio is down, postpone recording and use the time to fix the call path. |

Notes:

- If the ring is a PSTN callback, place it with the curl command in 2.3 using
  the browser session key. There is no dashboard button for outbound PSTN
  callback mode yet.
- The PRD paraphrase says "Wait, is this Mark?" The shipped opening line is the
  Character Bible line above. Use what the app actually says.
- The pre-roll is generated by `<Say>` in `/twiml/voice`. Do not cut it out; it is
  the consent and disclosure beat.
- Do not show a lock screen with notifications. Unlock the phone before rolling
  and enable Do Not Disturb.

### Beat 2: 0:14 to 0:35, Call 1

| Field | Detail |
| --- | --- |
| Visual | Two-shot or over-the-shoulder: phone at ear, laptop dashboard in frame. The memory graph is empty at the start. When the caller gives a first name, a `person` node pops in. The trust meter moves from 10 to 25. End the call on camera. |
| Audio | Natural exchange. Caller: `Wrong number, sorry. This is Alex.` Mira: `Alex. Okay. I will write that on the box so I do not do this again.` Keep the caller's real voice; do not dub it. |
| On-screen caption | `CALL 1: SUSPICION` then `GATE: caller_name != null` then `TRUST 10 -> <observed>`. The PRD target is 25; use the dashboard value from the take. |
| Judge criterion | Technological Implementation, Design (turn-taking), Innovation |
| What must be true | The extraction sidecar writes a `person` node for the caller's name and sets `callerName`. The gate passes in server code. Trust moves by the chapter rubric. Persist all of it before the call ends. |
| Fallback if the live call fails | Retake from a reset session. Do not seed chapter 2 to fake a passed gate. If the extraction lags a few seconds after hangup, hold the dashboard shot until the node appears, then cut. Do not edit in a node that was not written live. |

Production notes:

- Use a name you are comfortable publishing. `Alex` is a placeholder; the app
  accepts any first name the caller offers.
- If trust does not reach 25, check the extraction trust delta before recording
  again. A zero delta means the sidecar failed, not that the take was bad.
- Do not show the full session key. Crop the dashboard header or blur it.

### Beat 3: 0:35 to 1:05, browser callback (Call 2)

| Field | Detail |
| --- | --- |
| Visual | Laptop dashboard: press Trigger Callback. The call is placed immediately. Cut to the browser call UI ringing (the device that registered the `client:web_<uuid>` identity). Answer. Mira opens by referencing the caller's name and one concrete detail from Call 1. The dashboard chapter changes to Curiosity and the Call 1 node is still visible. |
| Audio | Mira: `You were just the first person all week who did not ask what the house is worth.` Then a specific recall, for example `Alex. You said your sister lives close. Is that the one who calls you, or the one you call?` |
| On-screen caption | `OUTBOUND CALLBACK` then `SAME SESSION / CROSS-CALL MEMORY` then `CHAPTER 2: CURIOSITY` |
| Judge criterion | Potential Impact (the NPC initiates), Technological Implementation (Voice SDK, callback) |
| What must be true | The callback rings the same `client:web_<uuid>` session. Chapter is 2. The caller's name and at least one fact node survive from Call 1. The dashboard and the phone read the same SQLite row. |
| Fallback if the live call fails | First check the PIN in the dashboard. A `401` means the header did not match. A `501` means Twilio is not configured; stop and fix the env. A `429` means the one-per-minute limit; wait and retake. Do not ring the phone from another phone and pretend it is Twilio. |

Production notes:

- The button says `Trigger Callback`. The route places the call immediately;
  there is no delay in the server code. Plan the cut for an immediate ring. Do
  not claim a scheduled callback.
- The rate limit is 1 per session per minute in Judge Mode and 1 per hour on the
  public path, persisted in SQLite. If a take fails, wait out the window. A
  restart does not reset the counter. Without the PIN, you get the 1 per hour
  window, so enter the PIN before recording.
- This beat is the strongest proof of cross-call memory. Give it room.

### Beat 4: 1:05 to 1:38, Call 4 stress test

| Field | Detail |
| --- | --- |
| Visual | Seed the session to Call 4 with `POST /api/judge/seed`; the dashboard stepper is read-only. Start the call. The Active Config panel shows `interruptSensitivity: high` and `maxSentences: 2`. Mid-sentence, the caller deliberately barges in. Mira stops cleanly and adapts. Then the caller goes silent; at 8 seconds Mira says `Hello? You still there?` |
| Audio | Mira in Trouble register, clipped and fast. Caller barge-in: `Wait, stop, listen to me.` Mira resumes without repeating the cut sentence. After the silence: `Hello? You still there?` |
| On-screen caption | `CALL 4: TROUBLE` then `DYNAMIC CONFIG: high` then `BARGE-IN < 400 ms` then `8 s SILENCE -> IN-CHARACTER NUDGE` |
| Judge criterion | Design (turn-taking, barge-in, pacing), Technological Implementation (dynamic config) |
| What must be true | The live call leg is rendered with Call 4 config. The relay receives an `interrupt` event and aborts the in-flight stream. The audio stops within the measured window, not just the transcript. The silence timer fires at 8 seconds. |
| Fallback if the live call fails | Retake. If barge-in does not stop the audio, do not speed up or cut the footage to fake it; the judge will hear the overlap. If the 8 second nudge does not fire, check the relay's silence timer and retake. Drop the beat entirely rather than claim a behavior that did not happen. |

Production notes:

- Seeding is a judge API control. Caption it as such. Do not imply the call
  progressed organically from Call 3 in the same take.
- The seeded session is written by `/api/judge/seed`; it emits a `seed` event.
  That is visible to a careful judge and is the honest way to jump chapters.
- Measure the barge-in with a stopwatch on the raw file if you put a number on
  screen. If you did not measure it, caption `BARGE-IN: ABORTS AUDIO` without a
  millisecond claim.
- The chapter jump changes server config and the next call leg. Twilio's
  `interruptSensitivity` is set when the TwiML is rendered. Do not claim a live
  mid-call attribute update; the dashboard shows the stored config.

### Beat 5: 1:38 to 1:55, resilience

**Status: blocked as written.** Read this before planning the shot.

The PRD beat says: trigger a WebSocket drop mid-call, the connection recovers via
SQLite session state, and Mira resumes in character with `Sorry, terrible line.`

What is actually true today:

- The `Simulate WS Drop` button in the Judge dashboard is disabled
  (`title="Requires live relay"`). There is no drop endpoint.
- If the relay is killed or the socket closes, Twilio invokes the `<Connect
  action>` and `/twiml/after` reconnects with `ttsProvider="Google"`.
- Session state (chapter, trust, nodes, turns) is in SQLite and survives.
- `/twiml/after` emits the chapter opening line, not a dedicated resume line.
  Mira does not say `Sorry, terrible line` on reconnect.

Pick one honest path:

**Path A, recommended: fix it, then shoot it.** Add a Judge Mode drop trigger
(for example, close the relay socket for the current session) and a resume
greeting when the session already has turns. Then shoot the PRD beat exactly.

**Path B, shoot a different recovery.** Force a TTS failure and show the Google
fallback on a new leg. Caption it `TTS FAILOVER / SESSION PRESERVED`, not
`WebSocket drop`. Show the trust meter and node count unchanged.

**Path C, cut the beat.** Use the 17 seconds for a longer ending split screen.
A missing beat is better than a false claim.

| Field | Detail |
| --- | --- |
| Visual | Mid-call, the connection drops. A brief silence, then the call reconnects. The dashboard still shows the same chapter, trust, and nodes. Mira returns in character. |
| Audio | `Sorry. Terrible line. I am still here. What were you saying?` Only if the resume line ships. Otherwise the opening line will play, which breaks the illusion. |
| On-screen caption | `RECONNECT / SQLITE STATE PRESERVED` then the measured recovery time if known |
| Judge criterion | Technological Implementation (graceful error recovery), Design |
| What must be true | The call leg recovers without a new session. Trust, chapter, and nodes are identical before and after. The caller does not have to repeat the whole story. |
| Fallback if the live call fails | Use Path B or Path C above. Never stage a fake error overlay or a fake reconnect. |

### Beat 6: 1:55 to 2:32, branching endings and the ending dossier

| Field | Detail |
| --- | --- |
| Visual | Split screen, two live sessions side by side. Left: seeded high trust, trust 82, three facts. Right: seeded low trust, trust 22. Same chapter label `CALL 5: RESOLUTION` on both. Each side shows a different ending branch. Then cut to `/ending?session=<high-trust-key>`: the dossier shows `YOUR ENDING`, real evidence, Call 05 duration, and the canonical epilogue text. Toggle the branch group to show a `PROJECTED` or `PREVIEW` branch on the other side. |
| Audio | Left: `I called Dale this morning. The house is off the market.` and the mailbox line. Right: `I signed this morning. Dale brought the papers to the kitchen table.` Do not play both at once; crossfade or use one audio track per half, sequentially. The epilogue on `/ending` is text only; do not add audio for it. |
| On-screen caption | `SAME CHAPTER` then `TRUST 82 + 3 FACTS -> KEEPS HOUSE` then `TRUST 22 -> SIGNS` then `YOUR ENDING` then `PROJECTED / PREVIEW` then `ONE MEMORY GRAPH, THREE ENDINGS` |
| Judge criterion | Innovation (branching narrative on memory), Potential Impact (replay value) |
| What must be true | Two isolated sessions. Chapter 5 on both. Different `ending_branch` values. The high trust branch references at least two seeded facts. `ending_delivered` is set for a delivered branch. The dossier labels `YOUR ENDING` only when the branch and flag agree; otherwise it labels `PROJECTED` or `PREVIEW`. Neither session sees the other's nodes. |
| Fallback if the live call fails | Record the two endings separately and split them in the edit. Caption it `two live calls, separate takes`. Do not duplicate one take and pretend it is two outcomes. If the high trust facts are not recalled, reseed and retake; do not edit in quotes. If no ending was delivered, show the dossier's projected state and label it honestly. |

Production notes:

- Use two browser profiles (or one normal and one private window) so the
  `localStorage` UUIDs differ. If you use the same profile, both panels share a
  session and the split screen is fake.
- Seed high trust and low trust with `POST /api/judge/seed`; the dashboard
  stepper is read-only. This is a Judge Mode control; caption it.
- The high trust preset is trust 82 with three fact nodes. The low trust preset
  is trust 22. Use the actual dashboard numbers, not these values if they differ.
- The ending is delivered on the first reply in chapter 5. You do not need a
  full call; one exchange per side is enough.
- Open `/ending` on the session you want to show. The branch group labels
  `YOUR ENDING`, `PROJECTED`, or `PREVIEW`; the evidence panel lists real memory
  nodes only.
- Audio: record each side with its own mic or earbud, then edit. Two live calls
  on speaker in the same room will bleed into each other.

### Beat 7: 2:32 to 2:50, system docs and measured metrics

| Field | Detail |
| --- | --- |
| Visual | Open `/docs` for the static architecture still: routes, TwiML template, six SQLite tables, 2,000 ms LLM failover, TTS fallback, 7,200-character context cap, manual purge, and known gaps. Cut to a real p50/p95 readout from the judge dashboard. |
| Audio | No music. A short voice-over is optional. Captions carry the claim. |
| On-screen caption | `SYSTEM ARCHITECTURE // /docs` then `p50 <measured> ms / p95 <measured> ms` then `n = <sample count>` then `TURN LATENCY, MEASURED <date>` |
| Judge criterion | Technological Implementation, Presentation |
| What must be true | The `/docs` page matches the shipped system, not an aspiration. The latency numbers come from the running app's telemetry window. The sample count is visible. |
| Fallback if the live call fails | Use `/docs` as the architecture still. If there is no measured sample, omit the latency number. Do not use the static sample values from the landing kit as if they were live. |

Critical accuracy note: the dashboard's p50/p95 are percentiles of
`totalTurnMs`, the time from caller prompt to the final text chunk. They are not
first-audio-to-caller latency. Caption them as turn latency. The PRD's 1,500 ms
p95 target is a first-audio target and is not proven by this number.

---

## 4. Timeline budget

| Beat | Start | End | Duration | Content |
| --- | --- | --- | --- | --- |
| 1 | 0:00 | 0:14 | 14 s | Cold open, pre-roll, first Mira line |
| 2 | 0:14 | 0:35 | 21 s | Call 1, name captured, trust 10 to 25 |
| 3 | 0:35 | 1:05 | 30 s | Browser callback, cross-call memory |
| 4 | 1:05 | 1:38 | 33 s | Call 4, high sensitivity, barge-in, silence |
| 5 | 1:38 | 1:55 | 17 s | Resilience (see blocked status) |
| 6 | 1:55 | 2:32 | 37 s | Split-screen endings and ending dossier |
| 7 | 2:32 | 2:50 | 18 s | System docs and measured metrics |
| Total | 0:00 | 2:50 | 170 s | Maximum |

If a beat runs long, cut words from the caller, not the proof. The graph pop, the
trust change, and the ending branch are the evidence.

---

## 5. Pre-record checklist

Run this every recording day, in this order.

### 5.1 App and data

- [ ] Reset the recording session with `Reset Memory`. Confirm chapter 1 and
      trust 10.
- [ ] Seed high trust for Call 5 and verify the high ending plays.
- [ ] Reset, seed low trust for Call 5 and verify the low ending plays.
- [ ] Reset again so Call 1 starts clean.
- [ ] Verify the callback works on the exact phone and laptop you will use.
      Enter the PIN in the dashboard.
- [ ] Verify the 8 second silence nudge and the 6 minute warning if those beats
      are in the cut. Do not discover them live.
- [ ] Open `/ending` after the high-trust Call 5 and confirm `YOUR ENDING`, real
      evidence, Call 05 duration, and the epilogue text.
- [ ] Open `/ending` on a session with no delivered ending and confirm
      `PROJECTED` or `PREVIEW`, not `YOUR ENDING`.
- [ ] Open `/docs` and confirm the TwiML template shows environment labels, not
      `app.example.com` or `{{}}`.
- [ ] Open the `#call-pstn` modal and confirm `provisioned` or `unprovisioned`
      matches the deployment. If unprovisioned, no number and no QR appear.
- [ ] Verify drop recovery only if you are shooting Beat 5. If the resume line is
      not implemented, choose Path B or Path C.
- [ ] Confirm the two profiles for the split screen have different session keys.
- [ ] Confirm the dashboard shows live data, not the SAMPLE badge.
- [ ] Check that no test session contains a real friend's name or number.

### 5.2 Device and privacy

- [ ] Phone unlocked, Do Not Disturb on, notifications cleared.
- [ ] Home screen and lock screen free of personal photos and email previews.
- [ ] Laptop desktop clean. Close Slack, mail, password managers, and any tab with
      a secret.
- [ ] Hide bookmarks bar, downloads shelf, and browser profile name.
- [ ] Blur the session key, PIN field, and any E.164 number in the final edit.
- [ ] Turn off automatic updates and sleep.
- [ ] Disable the laptop microphone for the call tab to avoid a double answer.
- [ ] Put the phone in a stable position. A moving handset looks amateurish and
      adds handling noise.

### 5.3 Network and power

- [ ] Wired ethernet on the laptop. Backup hotspot ready.
- [ ] Phone on Wi-Fi with strong signal, or carrier data if Wi-Fi calling is
      enabled. Test the exact path.
- [ ] Laptop plugged in. Phone above 50 percent.
- [ ] Twilio balance above $15 and the number live.
- [ ] Confirm the promo did not expire. If it did, the top-up already happened.
- [ ] Close bandwidth-heavy apps.

### 5.4 Audio

- [ ] Wired lavalier on the caller, clipped below the collar, cable hidden.
- [ ] Phone on speaker at a fixed distance, or a clean line-out if the device
      supports it. Do not hold the phone against the mic.
- [ ] Audio interface at 48 kHz, 24 bit. Disable AGC, noise suppression, and echo
      cancellation.
- [ ] Record two tracks: caller mic and phone/dashboard audio. Sync with a clap
      at the top of each take.
- [ ] Monitor on closed-back headphones. No laptop speakers; feedback ruins the
      call.
- [ ] Target peaks around -12 dBFS and about -18 LUFS integrated. No limiter that
      pumps.
- [ ] Room treatment: close windows, turn off HVAC and fans, soft furnishings
      behind the phone.
- [ ] Record a 30 second test and listen on a phone speaker. If Mira sounds
      thin or metallic, fix it before the real take.

### 5.5 Picture

- [ ] 1920x1080, 16:9, 30 or 60 fps. No vertical crop.
- [ ] Dashboard at 100 percent zoom; text legible at 1080p.
- [ ] Phone screen and laptop screen exposed correctly. No blown highlights.
- [ ] Two camera angles minimum: phone close-up and dashboard medium shot. A
      third wide shot is optional.
- [ ] Frame the dashboard so the memory graph, trust meter, and config panel are
      visible without scrolling. Practice the scroll if you must.
- [ ] Slate each take with the date, beat number, and take number.

---

## 6. Three-take guidance

### Take 0: technical rehearsal

No recording. Walk the full sequence once: call, name, hang up, callback, seed
Call 4, barge-in, silence, seed Call 5 high, seed Call 5 low. Fix anything that
requires a reset now.

### Takes 1 and 2: clean performance

Record each beat twice. Slate both. Do not stop a take for a small stumble; keep
going and decide in the edit. A natural recovery is better than a perfect line
delivered stiffly.

### Take 3: safety

Only if both takes have a real defect (audio drop, gate failure, wrong ending).
Do not record a third take just because you blinked.

### Selection rules

- Pick per beat, not per take. Clothes, light, and phone position must match.
- Cut on breaths and natural pauses, never mid-word.
- Keep the graph pop and the trust change in the same shot as the line that
  caused them. That is the proof.
- If a take has a great performance but a failed gate, do not use it. The state
  is the product.
- Keep a log:

| Beat | Take | Start time | Result | Keep? | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | 1 | 00:00:12 | | | |
| 1 | 2 | 00:03:40 | | | |
| 2 | 1 | | | | |
| 3 | 1 | | | | |
| 4 | 1 | | | | |
| 5 | 1 | | | | |
| 6 left | 1 | | | | |
| 6 right | 1 | | | | |
| 7 | still | | | | |

### Edit rules

- No music, no whooshes, no artificial phone ring sound effects. Use the real
  ringback.
- No speed ramps. If barge-in is slow, the edit cannot fix it.
- Captions: one or two lines, high contrast, safe area, no em dashes.
- Keep the pre-roll. It is the consent beat.
- End on the architecture still, not on a logo. The last frame can be the
  measured p95 and the project URL in small text.

---

## 7. Fallback matrix

| Failure | Do not do this | Do this |
| --- | --- | --- |
| Twilio call will not connect | Use the simulation mode as if it were live | Stop. Fix the token, relay, or balance. Reschedule. |
| Browser callback returns 401 | Remove the PIN to "make it work" | Enter the correct PIN. Keep the gate on. |
| Browser callback returns 501 | Record the simulated leg | Set the missing Twilio secrets, restart, retest. |
| Callback rate limited | Restart the app mid-take and lose the take | Wait 60 seconds, then retake the beat. |
| Call 1 gate does not pass | Seed chapter 2 and imply it happened live | Reset and retake. Check extraction logs. |
| Barge-in does not stop audio | Cut the overlap out | Retake. If it still fails, drop the millisecond claim or the beat. |
| Silence nudge does not fire | Add a fake silence in the edit | Check the relay timer and retake. |
| WS drop cannot be triggered | Fake a reconnect screen | Use the TTS failover path or cut the beat. |
| High trust ending does not recall facts | Dub the facts in post | Reseed with three facts and retake. |
| p95 is missing or above target | Show the sample landing-kit numbers | Show the real number, or omit the number. |
| Phone audio is noisy | Use heavy noise removal that makes Mira sound synthetic | Fix the room and retake. |

---

## 8. Final file checklist

- [ ] Runtime 2:50 or less. Verify in the editor, not by eye.
- [ ] 1920x1080, 16:9, H.264 MP4, AAC audio, 48 kHz.
- [ ] Audio peaks under -1 dBFS, no clipping, no hum.
- [ ] Captions burned in or uploaded as a subtitle track. English only.
- [ ] No PIN, secret, full session key, personal phone number, or notification.
- [ ] Every caption is true for the take shown.
- [ ] Seeded beats are labeled `Judge Mode`.
- [ ] The p50/p95 caption says `turn latency` unless first-audio telemetry ships.
- [ ] Public YouTube URL, title `Off by One - Twilio Voice AI Hackathon`, no
      misleading thumbnail.
- [ ] The URL is pasted into Devpost before the Jan 19 submission.
- [ ] A backup copy exists on a second disk and in cloud storage.

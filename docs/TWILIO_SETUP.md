# Twilio Setup Runbook - Off by One

**Status:** Operator runbook, v0.2
**Last updated:** 2026-12-15
**Owner:** Telephony lead (placeholder: `<name>`)
**Scope:** Twilio number, TwiML App, Conversation Relay, voice selection, geo
permissions, billing guards, and end-to-end verification for the Twilio Voice AI
Hackathon.

This runbook is written for the Twilio Console and the deployed Off by One
container. It does not contain real credentials, phone numbers, account SIDs, or
a deployed URL. Replace every `<placeholder>` during setup.

---

## 0. Status legend and current state

| Label | Meaning |
| --- | --- |
| implemented | Code exists in this repository and is exercised by tests or the relay smoke script. |
| requires console setup | Manual action in the Twilio Console or Twilio billing. Code cannot do it. |
| planned | Not built yet. A TODO must close before the item can be claimed in the demo, README, or Devpost. |
| blocked | Cannot be completed until a dependency ships or a live account exists. |

As of 2026-12-13:

- No live Twilio call has been placed end to end (gap G1 in `docs/ROADMAP.md`).
- No PSTN number has been provisioned (gap G4).
- The $25 hackathon promo has been requested. Redemption in Billing and the
  account upgrade are the next required console steps. Trial accounts do not
  include Conversation Relay.
- Conversation Relay requires accepting the Predictive and Generative AI/ML
  Features Addendum in the Twilio Console before the first live call.
- The TwiML and Conversation Relay XML are implemented in `src/app/twiml/voice/route.ts`.
- Provider failover to Google TTS is implemented in `src/app/twiml/after/route.ts`.
- Browser callback is implemented in `src/app/api/judge/callback/route.ts`, with
  persistent SQLite rate limits in `src/lib/rate-limit.ts`.
- PSTN outbound callback is **implemented in the API** with `mode: "pstn"` and a
  destination, gated by `JUDGE_PIN`. The Judge dashboard has no outbound PSTN
  callback field yet, so testing it requires a curl or an API client.
- The call stage at `/call` has a `#call-pstn` modal backed by
  `GET /api/twilio/pstn`. It reports `provisioned` or `unprovisioned` and shows
  no number or QR until a valid E.164 number is configured.
- The callback route supports a browser identity or a PSTN destination. Both
  reserve a row in `outbound_calls` before the Twilio REST call, so the limits
  survive a restart.
- Viewing a PSTN session in `/judge` now requires `POST /api/judge/unlock` with
  `JUDGE_ACCESS_KEY` (fallback `JUDGE_PIN`). Browser sessions use their own signed
  cookie and need no key. This does not change the number or the modal.
- `/twiml/voice` and `/twiml/after` validate `X-Twilio-Signature` when
  `TWILIO_AUTH_TOKEN` is set. A missing or invalid signature returns 403 and
  creates no session. Local unsigned requests are skipped only when no auth token
  is configured.
- `/twiml/voice` applies a `To` allowlist: `client:web_` browser identities,
  `TWILIO_PHONE_NUMBER` for inbound, and E.164 prefixes from
  `TWILIO_ALLOWED_TO_PREFIXES` (default `+1,+44,+61,+65,+62`). A disallowed
  destination gets a short spoken rejection and hangup.

---

## 1. Prerequisites

1. A Twilio account owned by the submitter, with the account SID and auth token
   available in the Console dashboard.
2. The account upgraded from trial to paid. Trial accounts play a trial message,
   restrict outbound destinations, and do not include Conversation Relay. Redeem
   the $25 promo code in Billing, then upgrade.
3. Accept the Predictive and Generative AI/ML Features Addendum in the Console:
   Communications > Voice > Settings > Privacy & Security. Conversation Relay
   requires this acceptance even after the account is upgraded.
4. A card or sufficient promo balance on file before 2027-01-24. The $25 promo
   credit expires on 2027-01-25 17:00 PT and does not guarantee continuity
   through judging.
5. The app deployed at `https://<app-domain>` with:
   - `PUBLIC_BASE_URL=https://<app-domain>`
   - `RELAY_WS_URL=wss://<app-domain>/ws`
   - a working TLS certificate for both HTTPS and WSS on the same origin
   - the relay reachable through the reverse proxy at `/ws`
6. The deployment runbook in `docs/OPERATIONS.md` completed, including the
   persistent volume at `/data`.
7. A test phone on a US or CA carrier, and a second device with a browser and
   microphone for the WebRTC leg.

If `get /api/twilio/token` returns `501 twilio_not_configured`, at least one of
the six Twilio variables in section 5 is missing. See section 11.

---

## 2. Buy or assign the PSTN number

**Status:** requires console setup. **Blocked until:** the app is deployed and
`https://<app-domain>/twiml/voice` returns HTTP 200.

1. Open Console > Phone Numbers > Buy a number.
2. Country: United States or Canada. Capabilities: Voice. Type: Local.
3. Prefer an area code that is not tied to the operator's home address. Avoid
   toll-free for this project: the story is a landline, and toll-free numbers
   have different verification and messaging rules.
4. Complete the purchase. Regulatory bundles may be required for some countries;
   a US or CA local number normally needs only an address on file.
5. Record the number in E.164 form, for example `<+1XXXXXXXXXX>`, as
   `TWILIO_PHONE_NUMBER`.
6. Open the number's configuration:
   - Friendly name: `Off by One PSTN`
   - Accept incoming calls: Yes
   - A call comes in: Webhook
   - URL: `https://<app-domain>/twiml/voice`
   - HTTP method: POST
   - Fallback URL: leave blank until a fallback webhook exists
7. Disable all messaging and fax capabilities on this number unless a future
   feature needs them. This removes an abuse surface.
8. Keep the number active through **2027-02-16**. Do not release it, do not let
   the balance lapse, and do not change the webhook during judging.
9. Add calendar reminders:
   - 2027-01-24: top up $20 and verify the number from an external phone.
   - 2027-02-01: confirm the number still rings and the webhook still returns 200.
   - 2027-02-17: earliest safe release date, after judging closes.

**Trial account check.** In a trial account, an unverified caller hears a Twilio
trial message and outbound calls are limited to verified numbers. If the number
was bought on a trial account, upgrade before the Jan 8 gate.

---

## 3. Create the TwiML App for the browser leg

The browser Voice SDK needs a TwiML App SID in its Voice grant. The app SID is
what makes an outbound browser call land on `/twiml/voice`.

**Status:** requires console setup.

1. Open Console > Voice > TwiML > TwiML Apps (the exact menu label varies by
   Console version; look for "TwiML Apps" under Programmable Voice).
2. Create a new TwiML App:
   - Friendly name: `Off by One Voice`
   - Voice Request URL: `https://<app-domain>/twiml/voice`
   - Voice Request method: POST
   - Status callback URL: leave blank until `POST /api/twilio/status` exists.
     That endpoint is **planned**. Pointing the status callback at
     `/twiml/after` is wrong: that route returns TwiML, not a status response.
3. Save. Copy the App SID (`AP...`) into `TWILIO_TWIML_APP_SID`.
4. Do not add a Voice Fallback URL that points at `/twiml/after`. Twilio invokes
   the fallback URL when the primary URL fails, but `/twiml/after` expects the
   `<Connect action>` callback shape. Provider failover is handled inside the
   TwiML app's `<Connect action>` instead.

**What the browser leg sends.** An outbound browser call sends
`From=client:web_<uuid>`. The TwiML route uses that value as the session key, so
browser memory stays with the browser UUID. A browser callback created by
`/api/judge/callback` adds `?session=client:web_<uuid>` explicitly. The `To`
value must be a `client:web_` identity, `TWILIO_PHONE_NUMBER`, or a prefix in
`TWILIO_ALLOWED_TO_PREFIXES`; otherwise `/twiml/voice` returns a spoken rejection
and hangs up.

---

## 4. Create API keys

**Status:** requires console setup. **Runtime status:** implemented; the token
route and callback route read these values.

1. Open Console > Account > API keys and tokens.
2. Create a Standard API key:
   - Friendly name: `off-by-one-runtime`
   - Key type: Standard
3. Copy the Key SID (`SK...`) into `TWILIO_API_KEY`.
4. Copy the secret **once** into `TWILIO_API_SECRET`. It is shown only at
   creation. Store it only in the hosting secret manager.
5. Copy the account auth token from the Console dashboard into
   `TWILIO_AUTH_TOKEN`. The callback route currently uses account SID plus auth
   token for the REST call, so both are required even though the Voice SDK uses
   the API key pair.
6. Do not use the account auth token as `TWILIO_API_SECRET`. They are different
   credentials.
7. Rotate both the key and the auth token if either appears in a log, a
   screenshot, a commit, or a support ticket. See section 12.

**Scope note.** This project uses a Standard API key, which has broad account
access. Twilio also offers restricted keys. If you create a restricted key,
grant only the Voice and Calls scopes the app needs, and verify the token route
and callback still work. Treat any key pair as a full account secret until proven
otherwise.

---

## 5. Environment variables

Set these in the hosting secret manager (Fly secrets, Railway variables, or the
container environment). Never commit them. `.env.example` documents the names
only.

| Variable | Value | Used by | Status |
| --- | --- | --- | --- |
| `TWILIO_ACCOUNT_SID` | `AC...` | REST calls, token minting | implemented |
| `TWILIO_AUTH_TOKEN` | account auth token | REST calls in the callback route | implemented |
| `TWILIO_API_KEY` | `SK...` | Voice access token | implemented |
| `TWILIO_API_SECRET` | key secret | Voice access token | implemented |
| `TWILIO_TWIML_APP_SID` | `AP...` | Voice grant `outgoingApplicationSid` | implemented |
| `TWILIO_PHONE_NUMBER` | `<+1XXXXXXXXXX>` | caller ID for callbacks, PSTN entry | implemented |
| `TWILIO_VALIDATE_SIGNATURE` | `1` (default) | skip is implicit when `TWILIO_AUTH_TOKEN` is empty; `0` disables the check explicitly | implemented |
| `TWILIO_ALLOWED_TO_PREFIXES` | `+1,+44,+61,+65,+62` | `/twiml/voice` `To` allowlist; US/CA, GB, AU, SG, ID | implemented |
| `TWILIO_VOICE_ID` | `<elevenlabs-voice-id>` | Conversation Relay `voice` attribute | implemented |
| `TTS_PROVIDER` | `ElevenLabs` | Conversation Relay `ttsProvider` | implemented |
| `STT_PROVIDER` | `Deepgram` | documentation only today; the TwiML hardcodes `Deepgram` | implemented (hardcoded) |
| `PUBLIC_BASE_URL` | `https://<app-domain>` | TwiML asset and action URLs | implemented |
| `RELAY_WS_URL` | `wss://<app-domain>/ws` | Conversation Relay WebSocket URL | implemented |
| `JUDGE_PIN` | `<judge-pin>` | PSTN and browser callback gate | implemented, timing-safe with a length caveat |
| `JUDGE_ACCESS_KEY` | `<judge-key>` | `POST /api/judge/unlock` for PSTN inspection; falls back to `JUDGE_PIN` when empty | implemented |
| `SESSION_COOKIE_SECRET` | long random value, 32 bytes or more | Signs the HttpOnly `obo_session` cookie | implemented, required in production |
| `SIMULATION_MODE` | `0` in production | disables mock providers | implemented |

Notes:

- `TWILIO_VOICE_ID` is the ElevenLabs voice ID when `TTS_PROVIDER=ElevenLabs`.
  If you switch to Google, the same variable must hold a Google voice name, or
  the call will use an invalid voice. Keep two values in the secret manager and
  change the pair together.
- The Google fallback voice is **not** an environment variable today. It is the
  hardcoded default `Google.en-US-Neural2-F` in
  `src/app/twiml/after/route.ts`. If the chosen fallback voice differs, that is a
  code change and a TODO, not a console change.
- `STT_PROVIDER` is read into config but the TwiML route hardcodes
  `transcriptionProvider="Deepgram"`. Do not claim a configurable STT provider.
- `SIMULATION_MODE=1` overrides the real providers for local work. Production
  must be `0`.

After changing any secret, redeploy or restart both the Next.js process and the
relay so `loadConfig()` observes the new values.

`TWILIO_VALIDATE_SIGNATURE=1` is the default and requires `TWILIO_AUTH_TOKEN` to
actually run. Set both in production. If `TWILIO_AUTH_TOKEN` is empty, the
webhooks skip signature validation so local unsigned curl requests still work;
that is a development convenience, not a production state. `TWILIO_ALLOWED_TO_PREFIXES`
is a comma-separated list of E.164 country prefixes. Keep it aligned with the
Twilio geo permissions in section 8. A prefix here does not grant geo permission
by itself; both layers must allow the destination.

`SESSION_COOKIE_SECRET` is not a Twilio credential, but the deployment is not
finished without it. Use a long random value and rotate it if it leaks; rotation
invalidates every browser session cookie. `JUDGE_ACCESS_KEY` is the key a judge
types to inspect a PSTN session. Keep it distinct from `JUDGE_PIN` if you can, so
you can rotate the inspection key without breaking the callback PIN.

---

## 6. Conversation Relay specifics

**Status:** implemented in `src/app/twiml/voice/route.ts`. The Twilio Console does
not host a separate Conversation Relay configuration for this app. The
`/twiml/voice` response emits the `<ConversationRelay>` element, and Twilio opens
the WebSocket described below.

The emitted shape is:

```xml
<Response>
  <Say voice="Polly.Matthew-Neural">Off by One. AI voice experience. Live transcript enabled; no audio is stored.</Say>
  <Play>https://<app-domain>/audio/ringback-cc0.mp3</Play>
  <Connect action="https://<app-domain>/twiml/after">
    <ConversationRelay applicationReconnect="true"
      dtmfDetection="false"
      hints="Off by One,Mira,Halvorsen,archivist,landline"
      interruptSensitivity="<chapter-value>"
      speechModel="nova-3-general"
      transcriptionProvider="Deepgram"
      ttsProvider="ElevenLabs"
      url="wss://<app-domain>/ws?session=<session-key>&amp;tier=<voice-tier>"
      voice="<TWILIO_VOICE_ID>" />
  </Connect>
</Response>
```

The TwiML does not set `welcomeGreeting`. Conversation Relay would speak that
attribute in addition to the opening line the relay bridge sends as the first
text message, so the caller would hear the opening twice. The relay bridge owns
the opening line on the initial setup and skips it on reconnects or resumed
sessions (`connectionType=reconnect` or `<Parameter name="resume" value="1"/>`).

| Attribute | Required value | Source | Status |
| --- | --- | --- | --- |
| `url` | `wss://<app-domain>/ws?session=<key>&tier=<tier>` | built from `RELAY_WS_URL` plus the session key and voice tier | implemented |
| `transcriptionProvider` | `Deepgram` | hardcoded in the TwiML route | implemented |
| `speechModel` | `nova-3-general` | hardcoded in the TwiML route | implemented |
| `ttsProvider` | `ElevenLabs` | `TTS_PROVIDER`, default `ElevenLabs` | implemented |
| `voice` | `<elevenlabs-voice-id>` | `TWILIO_VOICE_ID`, validated per provider; invalid or wrong-provider values fall back to the provider default | implemented |
| `interruptSensitivity` | `low` for Calls 1-3 and 5, `high` for Call 4 | `CHAPTER_CONFIG` in `src/lib/state-machine.ts` | implemented |
| opening line | sent as the first `text` message on initial setup | `openingLine()` in `src/server/prompts.ts` | implemented |
| `dtmfDetection` | `false` | hardcoded | implemented |
| `hints` | the fixed phrase list above | hardcoded | implemented |
| Google fallback voice | `en-US-Chirp3-HD-Aoede` | default in `/twiml/after` | implemented |
| Google fallback `ttsProvider` | `Google` | hardcoded in `/twiml/after` | implemented |

### Chapter pacing and greeting

| Call | Chapter | `interruptSensitivity` | Opening line (relay `text` message) |
| --- | --- | --- | --- |
| 1 | Suspicion | `low` | `Wait. You are not Martin from the probate office, are you?` |
| 2 | Curiosity | `low` | `You were just the first person all week who did not ask what the house is worth.` |
| 3 | The Favor | `low` | `I need an answer from someone who does not stand to inherit the floorboards.` |
| 4 | Trouble | `high` | `Hold on, he is knocking again. Tell me straight, do I open the door?` |
| 5 | Resolution | `low` | `I signed nothing yet. I wanted one more call before I decide.` |

Mid-call dynamic config is **planned as a true Twilio attribute update**. Today
the chapter config is chosen when the TwiML is rendered. A chapter jump during a
live call does not retroactively change the Twilio `interruptSensitivity` of that
call leg; it changes the next call leg and the server-side pacing. The Judge
Dashboard displays the stored config. Do not claim live mid-call attribute
updates in the demo unless they are implemented and observed.

### Optional attributes

`applicationReconnect="true"` is implemented in both TwiML routes and covered by
the API integration test. Twilio documents it as the switch that lets
Conversation Relay buffer and replay events after a WebSocket drop instead of
ending the call with a `failed` status.

The remaining optional attributes are still not enabled:

- `echoPromptFiltering`
- `speechTimeout`

Do not add them to production XML until the Twilio Conversation Relay schema
confirms the exact names and accepted values. A wrong attribute can cause a
TwiML error that drops the call.

## 6.1 Webhook authenticity and the To allowlist

Both TwiML routes now check `X-Twilio-Signature` before any session write:

1. Twilio signs the exact public URL Twilio was configured with
   (`PUBLIC_BASE_URL` plus the route path and query string) plus every POST
   parameter, sorted by name, concatenated as `name + value`, with HMAC-SHA1
   using `TWILIO_AUTH_TOKEN`.
2. `/twiml/voice` and `/twiml/after` recompute that digest and compare it with
   `crypto.timingSafeEqual`.
3. A missing or invalid signature returns HTTP `403`. No session row is created
   and no TwiML is returned.
4. Validation runs only when `TWILIO_AUTH_TOKEN` is set. When it is empty, the
   route logs no failure and serves unsigned requests, which is how local curl
   smoke tests work. `TWILIO_VALIDATE_SIGNATURE=0` disables the check explicitly.

This means a real Twilio request must carry a valid signature once the auth token
is configured. A local `curl -X POST /twiml/voice` without a signature works only
while the auth token is empty, and it returns `403` on a deployed instance with
the token set. That is expected, not a regression.

**WebSocket gap.** Twilio also sends `X-Twilio-Signature` on the initial
Conversation Relay WebSocket handshake. The relay does not validate that header
yet. Call sockets are accepted from anyone who knows a session key, while the
browser judge feed uses the same `/ws` endpoint without a Twilio signature. This
is a pre-submission hardening item, not a blocker for the first rehearsal. The
fix is to validate only handshakes that carry a `session` parameter and exempt
`?role=judge`, or to move the judge feed behind its own authenticated endpoint.

`/twiml/voice` then applies the `To` allowlist:

| `To` value | Decision |
| --- | --- |
| `client:web_...` | Allowed. The browser Voice SDK identity. |
| `TWILIO_PHONE_NUMBER` in E.164 | Allowed. Inbound call to the project number. |
| E.164 with a prefix in `TWILIO_ALLOWED_TO_PREFIXES` | Allowed. Default `+1,+44,+61,+65,+62`. |
| Anything else, including a blocked country or a short code | Rejected with a short `<Say>` and `<Hangup>`; no session, no ConversationRelay. |

Validation order is signature, then allowlist, then session lookup and creation,
then TwiML. A rejected request never writes a session.

**Test a disallowed destination.** With the app running and `TWILIO_AUTH_TOKEN`
set, a correctly signed request is hard to hand-craft. Use one of these instead:

1. Unit or route test: call the `/twiml/voice` handler with a test auth token and
   a signed body whose `To` is `+999...`, then assert the response is TwiML with
   `<Say>` and `<Hangup>`, and assert no session row was created.
2. Twilio test call: open the TwiML App in Console, use "Call" with
   `To=+999...` only on a test account, and confirm the caller hears the short
   rejection instead of Mira.
3. Development only: set `TWILIO_AUTH_TOKEN` empty so the signature check is
   skipped, then `curl -X POST ".../twiml/voice" -d "From=client:web_test&To=+999..."`.
   Confirm the rejection TwiML. Re-set the token before any real test.

Do not set `TWILIO_VALIDATE_SIGNATURE=0` in production to make a curl test pass.
Use a signed request or a route test.

---

## 7. Voice selection and audition

**Direction (locked in PRD 4.1 and `docs/CHARACTER_BIBLE.md`):** understated North
American female, perceived age mid-30s to early 40s, close-mic, slight rasp,
unhurried. No podcast energy, no customer-service warmth, no noir whisper.

### Audition procedure

Audition at least three ElevenLabs voices. Use the same script and the same
model for all three so the comparison is fair.

1. In ElevenLabs, filter the Voice Library by:
   - Language: English (US)
   - Gender: female
   - Age: 30s to 40s
   - Accent: American
   - Use case: conversational
   - Style: calm, narration, or conversational, not "energetic"
2. Add three candidates to the workspace. Name them A, B, and C in the audition
   log. Do not choose by name or popularity.
3. Use the Eleven Flash v2.5 model, the same model family named in the PRD.
4. Read this 45 to 60 second script in each voice:
   - `Wait. You are not Martin from the probate office, are you?`
   - `It is a house. It has a roof. I am trying to make it someone else's problem.`
   - `Sorry. This old line keeps cutting out. Say that again?`
   - The first two paragraphs of the high trust ending, including `A. Halvorsen`
     read as initials then surname.
5. Score each candidate from 1 to 5 on:
   - perceived age (target mid-30s to early 40s)
   - close-mic intimacy
   - natural, unpushed rasp
   - unhurried pacing with real pauses
   - no upward inflection at statement ends
   - survives 1.25x playback without sounding like an ad
6. Pick the highest total. If two tie, prefer the one that sounds less
   "produced".
7. Place the chosen voice ID in `TWILIO_VOICE_ID` in the hosting secrets.
8. Record the decision in the table below. Do not commit an API key. A voice ID
   is not a secret, but this runbook uses a placeholder to avoid stale IDs.

| Slot | Voice ID | Perceived age | Rasp | Pace | Total | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| A | `<voice-id-A>` | `<1-5>` | `<1-5>` | `<1-5>` | `<sum>` | `<audition notes>` |
| B | `<voice-id-B>` | `<1-5>` | `<1-5>` | `<1-5>` | `<sum>` | `<audition notes>` |
| C | `<voice-id-C>` | `<1-5>` | `<1-5>` | `<1-5>` | `<sum>` | `<audition notes>` |
| Chosen | `<chosen-voice-id>` | | | | | `<why this one>` |

### ElevenLabs settings

Start conservative and change one control at a time:

- Stability: mid to high. Low stability makes the read drift and adds performative
  emotion.
- Similarity: default or slightly above default. Very high similarity can make
  the read brittle and metallic over telephony.
- Style exaggeration: 0 or very low. Mira does not perform.
- Speaker boost: off for the telephone mix. It tends to add presence that fights
  the landline illusion.
- Speed: 0.9 to 1.0. The pauses matter more than a slow rate.

These are starting points, not verified optimal values. Record every change and
re-audition on a real phone call, not only in the browser player.

### Google Neural2 fallback

The fallback must be a US English female Neural2 voice with a neutral,
unhurried read. The code default is `Google.en-US-Neural2-F`. Verify the exact
voice string against the Twilio `<Say>` voice list for the account and region.
If the default is wrong, change it in `src/app/twiml/after/route.ts` (code TODO)
and record the verified value here.

| Fallback field | Value |
| --- | --- |
| Provider | `Google` |
| Voice string | `Google.en-US-Neural2-F` (verify) |
| Verified on | `<date>` |
| Sounds acceptable on a phone | `<yes/no>` |
| Notes | `<notes>` |

Acceptance for either voice:

- A stranger can listen for 20 seconds without asking whether it is a recording.
- The three-push AI disclosure sounds flat and quiet, not dramatic.
- `Sorry, this old line keeps cutting out` sounds like a bad line, not an
  apology to a customer.
- No line is rushed to fill silence.

---

## 8. Geo permissions and abuse surface

**Status:** requires console setup. **Code support:** none. Twilio enforces it.

1. Open Console > Voice > Settings > Geographic permissions (label varies).
2. Allow voice origination only for:
   - United States
   - Canada
   - United Kingdom
   - Australia
   - Singapore
   - Indonesia
3. Block every other country and region, especially premium-rate destinations.
4. Keep SMS, MMS, fax, and WhatsApp permissions disabled on this account unless a
   future feature needs them. This project is voice only.
5. Do not enable international outbound calling "just in case". Judges in the six
   allowed countries can still call the number and receive a browser callback.
6. Re-check the geo list after any Twilio support change or account migration.

Why these six: the PRD names US, CA, GB, AU, SG, and ID for judge access and
anti-fraud. The list is intentionally short. A wider list raises toll-fraud risk
without helping the submission. `TWILIO_ALLOWED_TO_PREFIXES` mirrors this list as
`+1,+44,+61,+65,+62`. Keep the two in sync: the app allowlist rejects a `To`
before TwiML, and Twilio geo permissions still block a destination that the app
allows if the console list is narrower.

**PIN-gated PSTN callback context.** The PIN is an abuse speed bump, not strong
authentication. It is shared with judges in the Devpost testing instructions, so
treat it as semi-public. It must never be the only control on an international
outbound path. Geo permissions and the 20 calls per day cap are the real limits.
The separate `JUDGE_ACCESS_KEY` (or the same PIN as fallback) unlocks PSTN session
inspection; it does not authorize an outbound call.

---

## 9. Billing, promo credit, and usage controls

**Status:** requires console setup. Some auto-throttle behavior is planned in
app code; the rest is operator action.

### Promo credit

- Request the **$25 Twilio promo credit on 2026-12-12**. Do this before the
  Twilio holiday freeze, which runs from **2026-12-23 to 2027-01-04**.
- Use the promo form or Discord channel named in the hackathon materials. Keep
  the confirmation email or ticket ID in `<promo-reference>`.
- The promo expires on **2027-01-25 17:00 PT**. It cannot be the only balance
  during judging, which runs 2027-02-04 to 2027-02-16.

### Usage trigger

1. Open Console > Billing > Usage triggers.
2. Create a trigger:
   - Trigger at: **$15** of usage
   - Action: send an email to `<alert-email>` and, if available, call a webhook
   - Repeat: once per billing period or once per threshold, depending on Console
     options
3. The PRD describes the trigger as "webhook alert plus auto-throttle to Google
   Neural2". Today the alert is manual and the throttle is an operator action:
   set `TTS_PROVIDER=Google`, restart, and confirm `/twiml/voice` emits
   `ttsProvider="Google"`. Automatic throttle on the trigger webhook is
   **planned** and must not be claimed as implemented.
4. Record the trigger ID in `<usage-trigger-id>`.

### Top-up and continuity

- Add **$20 real balance plus a card on file by 2027-01-24**.
- Confirm the card is valid through 2027-02-17.
- Auto-recharge, if enabled, must have a low threshold and a hard monthly cap.
  Do not leave an uncapped card on a toll-fraud-prone account.
- Keep at least $5 of balance after the top-up. A balance failure during judging
  is a SEV1 incident (see `docs/OPERATIONS.md`).

### Budget guardrails

| Guard | Setting | Owner |
| --- | --- | --- |
| Usage trigger | $15 email alert | Telephony lead |
| Promo request | $25 by 2026-12-12 | Telephony lead |
| Real top-up | $20 by 2027-01-24 | Telephony lead |
| TTS throttle | Switch to Google at 85 percent of ElevenLabs quota | Voice lead |
| Outbound call cap | 20 per day across browser and PSTN | App (SQLite `outbound_calls`) |
| PSTN target cap | 1 per destination per hour | App (SQLite `outbound_calls`) |
| Browser callback cap | 1 per session per minute in Judge Mode, 1 per hour public | App (SQLite `outbound_calls`) |
| Call duration | 6 minutes hard cap | App (implemented) |
| Global calls | 50 per day, inbound included | App (planned) |

---

## 10. Verification checklist

Run these in order after the number, TwiML App, secrets, and deployment are in
place. Record the date, call SID, and observed result. A checked box without a
call SID is not evidence.

| ID | Test | Steps | Expected | Status |
| --- | --- | --- | --- | --- |
| V1 | Inbound PSTN | Dial `<+1XXXXXXXXXX>` from a US or CA mobile phone. Unlock PSTN inspection first with `POST /api/judge/unlock` and the judge key, then open `/judge?session=<E.164>`. | Short pre-roll, CC0 ringback, Mira answers with the Call 1 opening line. Dashboard shows the caller E.164 as the session key after unlock; before unlock the session read returns `403`. | blocked: number not provisioned |
| V2 | Browser outgoing | Open `https://<app-domain>/call`, press Pick Up, allow microphone. Then open `https://<app-domain>/judge` for the dashboard. | Token mints, a real Twilio WebRTC call connects, Mira answers, and the dashboard updates chapter and trust. | blocked: no deployed app |
| V3 | Browser incoming callback | In the Judge dashboard, enter `JUDGE_PIN`, press Trigger Callback. The dashboard sends the callback immediately; register the browser in `/call` for the same session first. | The browser rings, answering connects to the same `client:web_<uuid>` session, and Mira recalls the Call 1 name or detail. | blocked: depends on V2 |
| V4 | PIN-gated PSTN callback | POST `/api/judge/callback` with `mode: "pstn"` and a destination. Test without a PIN, with a wrong PIN, then with the correct PIN. | `403 pin_not_configured` if `JUDGE_PIN` is unset, `401` for a wrong PIN, `200` with a call SID for the correct PIN, and `429` when a limit is hit. Restart and retry to prove the limits persist. | implemented, unverified live; no panel UI |
| V5 | TTS failover | Force an ElevenLabs failure, or end the `<Connect>` with an error and let `/twiml/after` run. | The call continues with `ttsProvider="Google"`, the Neural2 fallback voice, and the same session state. | blocked: needs a live call |
| V6 | 6 minute cap | Stay on a call past 5:15 and 6:00. | In-character warning at 5:15, sign-off at 6:00, clean end, `call_capped` event in the dashboard. | implemented, unverified live |
| V7 | 8 second silence | Stay silent for 8 seconds, then another 8 seconds. | First silence gets an in-character nudge; the second ends the call warmly. No fourth nudge. | implemented, unverified live |
| V8 | Session isolation | Two browsers with different UUIDs call at the same time. Each browser uses its own signed `obo_session` cookie. | Separate chapter, trust, nodes, turns, and callbacks. No shared memory. A PSTN session still needs the judge unlock cookie to view. | implemented, needs live proof |
| V9 | 20 clean calls | Run 20 consecutive calls across both access paths. | No unrecovered crash, p95 under the target, all three endings reachable. | blocked |
| V10 | PSTN status modal | Open `https://<app-domain>/call`, press `Call by Phone`. | The `#call-pstn` modal calls `GET /api/twilio/pstn`. `unprovisioned` shows no number and no QR; `provisioned` shows the real E.164 number and display form. | implemented; status depends on deployment config |
| V11 | Judge unlock for PSTN inspection | Request a PSTN key in `/judge` before unlock; then `POST /api/judge/unlock` with the key; then `POST /api/judge/lock`. | `403` before unlock, `200` after, `403` again after lock. A wrong key returns `403`, and the unlock route is limited to 5/min. | implemented, needs live proof |
| V12 | Unsigned TwiML rejected | With `TWILIO_AUTH_TOKEN` set, `curl -i -X POST https://<app-domain>/twiml/voice -d "From=client:web_test&To=+1XXXXXXXXXX"` and repeat on `/twiml/after`. | `403`, no session created, no TwiML body. A correctly signed Twilio call still reaches Mira. | implemented, needs live proof |
| V13 | Disallowed To rejected | Call `/twiml/voice` with a valid signature and `To=+999...`, or run the route test in 6.1. | TwiML with a short `<Say>` and `<Hangup>`; no session and no `<ConversationRelay>`. The dialer hears the rejection, not Mira. | implemented, needs live proof |

### V4 detail: what is actually built

The callback route accepts:

```json
{
  "sessionKey": "client:web_<uuid>",
  "mode": "pstn",
  "to": "+1XXXXXXXXXX"
}
```

- Browser mode is the default and requires a `web_` identity.
- PSTN mode requires an E.164 destination and a configured `JUDGE_PIN`.
- Without a configured PIN, PSTN mode returns `403 pin_not_configured`.
- A wrong or missing PIN returns `401 unauthorized`.
- A malformed destination returns `400 invalid_to`.
- Limits are reserved in SQLite before the call: 1 per session per minute in
  Judge Mode, 1 per session per hour public, 1 per PSTN target per hour, 20
  outbound per day. The reservation is released if Twilio rejects the call.

Example:

```bash
curl -i -X POST https://<app-domain>/api/judge/callback \
  -H "content-type: application/json" \
  -H "x-judge-pin: <judge-pin>" \
  -d '{"sessionKey":"client:web_<uuid>","mode":"pstn","to":"+1XXXXXXXXXX"}'
```

Because the callback passes `?session=<sessionKey>` to `/twiml/voice`, a PSTN
callback can use a browser session key. That is how the demo can show a real
phone call and a browser dashboard on the same memory graph. It does not merge a
phone call that dialed the number itself: that path uses the E.164 key.

### V10 detail: PSTN status modal

`/call` renders a `Call by Phone` control. It opens `#call-pstn`, which fetches `GET /api/twilio/pstn` on open.

- With no Twilio configuration or no valid `TWILIO_PHONE_NUMBER`, the response is `{"status":"unprovisioned"}`. The modal says `PSTN LINE NOT PROVISIONED YET` and shows no number and no QR code.
- With a configured E.164 number, the response is `{"status":"provisioned","number":"...","display":"..."}`. The modal says `PSTN NUMBER CONFIGURED` and shows the real number. This means config and env are present, not that the line was verified live.
- The route never returns the account SID, auth token, API key, API secret, TwiML app SID, or `JUDGE_PIN`.

The modal is for inbound dial-in status. A PSTN outbound callback remains API-only; there is no dashboard field for it.

### V11 detail: judge unlock for PSTN inspection

A browser cannot read a PSTN E.164 session with its own `obo_session` cookie. The
session routes return `403` until a judge unlocks inspection:

```bash
curl -i -X POST https://<app-domain>/api/judge/unlock \
  -H "content-type: application/json" \
  -d '{"key":"<judge-key>"}'
```

- A valid `JUDGE_ACCESS_KEY` (or `JUDGE_PIN` fallback) sets the HttpOnly
  `obo_judge` cookie.
- A wrong key returns `403 INVALID_JUDGE_KEY`. If neither variable is configured,
  the route returns `503 JUDGE_KEY_NOT_CONFIGURED` rather than opening access.
- Scripts and the curl checks can also send a valid `x-judge-pin` header instead
  of the cookie. Treat that header value as the same credential.
- The route is limited to 5 requests per minute; a burst returns `429` with
  `Retry-After`.
- `POST /api/judge/lock` clears the cookie. Read the PSTN session again to confirm
  it returns `403`.
- Unlocking PSTN inspection does not authorize the callback endpoint. The
  callback still checks `JUDGE_PIN`.

The `#call-pstn` modal still reports only inbound line status. It does not become
a judge console, and it never shows a number that is not configured.

Known gaps:

- No Judge dashboard field for outbound PSTN callback mode. Use curl.
- No global 50 calls per day cap; only the 20 outbound per day cap.
- The `x-judge-mode: 1` header is trusted for the shorter window. Set a PIN.
- TwiML signature validation is implemented for a configured `TWILIO_AUTH_TOKEN`; it is skipped when the token is empty, which must not happen in production.
- The `To` allowlist is implemented, but the token bootstrap is still open and the API limiter is in-memory. A caller can still mint a token and call an allowed prefix. See `docs/SECURITY.md` T1.
- The API limiter is in-memory per Next process. It resets on restart and is not
  shared with the relay; the 20/min token limit and the 5/min unlock limit are
  speed bumps, not durable caps.
- `SESSION_COOKIE_SECRET` has an insecure development fallback. Set a long random
  value in production.

---

## 11. Common failure modes and exact checks

| Symptom | Likely cause | Check | Fix |
| --- | --- | --- | --- |
| Caller hears "an application error has occurred" | Invalid TwiML, wrong content type, or a 500 from `/twiml/voice` | Twilio Console > Monitor > Debugger, latest error; then test the route locally with `TWILIO_VALIDATE_SIGNATURE=0` or a signed request. An unsigned curl returns `403` when `TWILIO_AUTH_TOKEN` is set, which is expected. | Fix the route error. The response to a valid Twilio request must be `text/xml`, 200, and well formed. Check every `&` is `&amp;`. |
| Twilio Debugger shows a webhook 404 or 502 | The app is down, the URL is wrong, or TLS is invalid | Check the deployed host and certificate; use a correctly signed request or a local run with `TWILIO_VALIDATE_SIGNATURE=0`. An unsigned curl returns `403` when the token is set. | Correct `PUBLIC_BASE_URL`, redeploy, recheck the number and TwiML App URLs. |
| Call connects, then total silence | Conversation Relay cannot open the WebSocket | Twilio Debugger for a Conversation Relay or WebSocket error; `npx wscat -c "wss://<app-domain>/ws?session=test"`; relay logs should show `connected` and `setup session=` | Confirm `RELAY_WS_URL=wss://<app-domain>/ws`, the Caddy `/ws` route, and that the relay process is running. A mixed `http` and `https` origin will fail. |
| `501 twilio_not_configured` on the token route | One of the six required Twilio variables is empty, or the process was not restarted | Compare the hosting secrets with section 5; restart Next and the relay | Set the missing value and redeploy. |
| `400 invalid_identity` on the token route | The browser identity does not match `web_[A-Za-z0-9_-]{6,64}` | Inspect `GET /api/twilio/token?identity=...` in the browser network tab | Regenerate the UUID with the helper in `src/lib/session-key.ts`; do not pass an E.164 number to the browser token route. |
| Callback returns `401 unauthorized` | `JUDGE_PIN` is set in the app but the dashboard field is empty or wrong, or the header name is wrong | Browser network tab: request headers must include `x-judge-pin` | Enter the PIN in the Judge dashboard. Never put the PIN in the URL. Restart after changing the secret. |
| Callback returns `429 rate_limited` | A persistent limit was hit: session, target, or daily | Response body has `reason` and `retryAfterSeconds`; query `outbound_calls` | Wait for the window. Do not restart to reset the limiter; it lives in SQLite and the restart will not help. |
| Callback returns `403 pin_not_configured` | PSTN mode was requested without a `JUDGE_PIN` | Check the hosting secret and restart | Set a strong PIN, redeploy, retry. Never leave PSTN mode open. |
| Callback returns `400 invalid_to` | PSTN destination is not E.164 | Inspect the `to` value | Use `+<country><number>`, for example `+1XXXXXXXXXX`. |
| Callback returns `502 twilio_call_failed` | Bad caller ID, unverified number on a trial account, geo block, or no Voice capability | Twilio Debugger for the outbound call SID; check the number's Voice capability and geo permissions | Use the provisioned `TWILIO_PHONE_NUMBER` as caller ID, upgrade the account, allow the destination region. |
| PSTN number does not ring | Number webhook unset, wrong HTTP method, number suspended, or caller country blocked | Console > Phone Numbers > the number > Voice configuration; Twilio Debugger | Set the webhook to `/twiml/voice` POST, confirm the balance, add the caller's country if it is in the allowed list. |
| Voice sounds wrong or robotic | Voice ID from the wrong provider, or the fallback is active | Fetch `/twiml/voice` and inspect `ttsProvider` and `voice`; check the relay logs for a fallback path | Keep `TTS_PROVIDER` and `TWILIO_VOICE_ID` from the same provider. Re-audition on a phone. |
| Call always ends at 6:00 | Expected hard cap | `call_capped` event and relay log | No fix. Plan the demo around it. |
| Every call gets the Call 1 opening line after a drop | `/twiml/after` re-renders the chapter opening, not a resume line | Relay log `setup session=` after the drop; listen to the first line | Code TODO: send a resume-specific line when the session already has turns. Do not claim the exact "Sorry, terrible line" recovery until this ships. |
| Browser rings twice or the wrong tab answers | The same `client:web_<uuid>` identity is registered in more than one tab or device | Twilio Debugger inbound call; count open tabs and devices | Keep one call tab per identity during recording. Close duplicate tabs. |
| `invalid_body` on the callback | JSON body missing or `sessionKey` longer than 200 characters | Network tab request body | Send exactly `{ "sessionKey": "client:web_<uuid>" }`. |
| Transcript export fails or is empty | Session key unknown, no turns yet, or the transcript route returned 404 | `curl -i "https://<app-domain>/api/session/transcript?key=..."`; check the Judge dashboard session key | Use the current session key. The endpoint returns 404 for an unknown session and text/plain for a known one. |

### Log lines to know

The relay prints:

- `[relay] listening on ...` when the WebSocket server starts.
- `[relay] setup session=<key> chapter=<n> call=<sid>` when Twilio completes the
  handshake. If this line never appears, the WebSocket did not connect.
- `[relay] socket closed ...` when the leg ends.

There is no per-turn structured log file today. `metrics.jsonl` contains latency
samples, not call outcomes. Use the Judge Dashboard events and the Twilio
Debugger together.

---

## 12. Rotation and shutdown

### If a credential leaks

1. Twilio Console > Account > API keys and tokens: delete the exposed key.
2. Rotate the account auth token if it leaked.
3. Create a replacement key, update the hosting secrets, and redeploy.
4. Check Console > Monitor > Usage for calls or messages you did not place.
5. Review `git log -p` and the CI secret scan output.
6. Record the incident in `docs/OPERATIONS.md` under the leaked key runbook.

If `SESSION_COOKIE_SECRET`, `JUDGE_ACCESS_KEY`, or `JUDGE_PIN` leaks, rotate it,
redeploy, and reissue the Devpost testing instructions where needed. Rotating the
session secret invalidates every browser cookie; rotating the judge key does not
by itself invalidate an existing `obo_judge` cookie, so rotate the session secret
too if you need to force every judge cookie to fail.

### If the number is compromised or spammed

1. Disable the number's voice webhook temporarily.
2. Restrict geo permissions to US and CA only.
3. Rotate the auth token and API key.
4. Re-enable the webhook and monitor for 24 hours.
5. If needed, buy a replacement number and update Devpost testing instructions
   before the submission deadline. Do not change the number during judging
   unless it is unusable.

### After judging

- Keep the number and app live through **2027-02-16**.
- On 2027-02-17 or later, after results are posted, release the number and stop
  the paid instance if the project is not continuing.
- Export the SQLite database and `metrics.jsonl` for the record before shutdown.
- Revoke the API key. Do not leave a funded, unpinned Twilio account.

---

## 13. Sign-off

| Item | Owner | Date | Evidence |
| --- | --- | --- | --- |
| Number purchased and webhook set | `<name>` | `<date>` | `<number SID>` |
| TwiML App created | `<name>` | `<date>` | `<app SID>` |
| API key created and stored | `<name>` | `<date>` | `<key SID>` |
| Secrets set in hosting | `<name>` | `<date>` | `<deploy id>` |
| Voice audition complete | `<name>` | `<date>` | `<chosen voice id>` |
| Geo permissions set to six regions | `<name>` | `<date>` | `<screenshot ref>` |
| $15 usage trigger set | `<name>` | `<date>` | `<trigger id>` |
| $25 promo requested | `<name>` | 2026-12-12 | `<promo reference>` |
| $20 top-up complete | `<name>` | `<date>` | `<billing ref>` |
| V1 inbound call passed | `<name>` | `<date>` | `<call SID>` |
| V2 browser call passed | `<name>` | `<date>` | `<call SID>` |
| V3 browser callback passed | `<name>` | `<date>` | `<call SID>` |
| V4 PSTN callback passed | `<name>` | `<date>` | `<call SID>` |
| V5 failover passed | `<name>` | `<date>` | `<call SID>` |
| V6 6 minute cap passed | `<name>` | `<date>` | `<call SID>` |
| V7 silence policy passed | `<name>` | `<date>` | `<call SID>` |

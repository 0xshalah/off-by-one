# Off by One - Session Progress Recap

**Last updated:** 2026-12-21
**Repository:** https://github.com/0xshalah/off-by-one
**Live demo:** https://off-by-one-production.up.railway.app
**Hackathon:** Twilio Voice AI Hackathon, Track 2 - The Voice-First NPC
**Submission deadline:** 2027-01-26 08:00 GMT+7 (2027-01-25 17:00 PT)
**Judging window:** 2027-02-04 to 2027-02-16 PT

**Update 2026-12-22:** The LLM provider integration was switched from
runcomputer to TokenRouter. The code now reads `TOKENROUTER_API_KEY`,
`TOKENROUTER_BASE_URL` (default `https://api.tokenrouter.com/v1`), and
`TOKENROUTER_MODEL` (default `deepseek/deepseek-v4.1-flash-1214-free`). The
update is live on Railway: `llmMode` is `tokenrouter`, `twilioConfigured` is
`true`, the PSTN number is provisioned, and the browser token endpoint works.
`TOKENROUTER_THINKING` defaults to `disabled`; with thinking enabled the model
produced 9 to 11 second turns, while disabled thinking measured 879 ms TTFT and
1106 ms total turn in a live simulate check and 632 ms TTFT in a live voice
call. `TOKENROUTER_REASONING_EFFORT` defaults to `low` for the enabled mode.
The sections below describe the older 2026-12-21 snapshot, when the deployment
still reported `runcomputer`.

**Live voice fix 2026-12-22:** Call Mira now holds a live browser call end to
end. The call-path defects fixed in this pass were: `call.codec` undefined on
accept, a missing `To` rejected on signature-valid `From=client:web_*` Voice SDK
calls, a wrong-provider `TWILIO_VOICE_ID` rejected by ConversationRelay before
the WebSocket opened, and TokenRouter reasoning latency. The relay no longer
uses `welcomeGreeting` because it would duplicate the opening line sent by the
bridge. A headless Chrome call with a synthetic speech WAV was transcribed by
Deepgram, answered by TokenRouter with TTFT 632 ms, and ended cleanly through the
UI hangup control. Remaining work is the demo video and Devpost fields.

---

## 1. Current snapshot

Checked against the live Railway deployment on 2026-12-21.

| Item | Status |
| --- | --- |
| `/api/health` | 200, `ok: true`, `db: "ok"`, `relay: "configured"` |
| Landing, `/docs`, `/judge` | 200 |
| Session bootstrap | 200, signed `obo_session` cookie, `HttpOnly` and `Secure` |
| WebSocket `/ws?role=judge` | Connected, `hello` received |
| LLM runtime | `llmMode: "runcomputer"` |
| LLM model | `deepseek-v4.1-flash-1214-free` via `https://api.runcomputer.id/v1` |
| Twilio runtime | `twilioConfigured: false` |
| PSTN status | `{"status":"unprovisioned"}` |
| Simulation mode | `simulated: true` because Twilio credentials are not live yet |
| Automated tests | 337 passing across 28 files |
| TypeScript | `tsc --noEmit` clean |
| Production build | Passing |
| License | MIT, detected on GitHub |
| Public repo | Yes |

The Railway URL is live, but the Twilio side is not yet live. The app is
currently running with the real runcomputer LLM and no real Twilio number.

---

## 2. Session chronology

### 2.1 Core product and pages

- The Switchboard landing was promoted to `/`.
- `/call` is the immersive call stage with the Twilio Voice SDK controller and
  the no-credential text simulation fallback.
- `/judge` is the live judge dashboard with transcript, memory graph, trust
  meter, gates, latency, relay status, reset, callback, and JSON export.
- `/ending` is the case dossier with delivered, projected, and undelivered
  states, plus the canonical `.txt` transcript download.
- `/docs` is the static, code-grounded architecture page.
- `/about` and `/?judge=1` remain permanent redirects.
- PSTN dial-in modal shows a real number only when provisioned, otherwise it
  says the line is not provisioned and shows no fake number or QR.

### 2.2 Security and access layer

- Added signed, HttpOnly `obo_session` and `obo_judge` cookies using
  HMAC-SHA256.
- Added `POST /api/session/bootstrap`, `POST /api/judge/unlock`, and
  `POST /api/judge/lock`.
- PSTN E.164 session keys now require judge access; otherwise the API returns
  `403 JUDGE_REQUIRED`.
- Browser sessions require a matching owner cookie; missing or wrong cookies
  return `401 SESSION_REQUIRED`.
- Added in-memory sliding-window API limits:
  - token: 20 per minute
  - simulate: 30 per minute
  - reset: 10 per minute
  - unlock: 5 per minute
- Rate-limited requests return `429 RATE_LIMITED` with `Retry-After`.
- Added the Security & Access tab in `/judge` with session integrity, rate
  limit policy, PSTN unlock and lock, audit events, and enforced endpoints.
- Hardened `/twiml/voice` and `/twiml/after` with Twilio signature validation
  (HMAC-SHA1 over the public URL plus sorted POST parameters) and a `To`
  allowlist:
  - `client:web_*`
  - own `TWILIO_PHONE_NUMBER`
  - E.164 prefixes `+1,+44,+61,+65,+62`
- Added `applicationReconnect="true"` to both ConversationRelay TwiML routes.
- Added a 25 second WebSocket heartbeat in the relay.
- Preserved the 6 minute call cap across reconnects by resuming the original
  `call_state.started_at` clock.
- Added `npm run preflight` to validate deployment environment and optionally
  probe `/api/health` and `/ws`.

### 2.3 UI and interaction hardening

Research found that almost no UI library was worth adding. The project kept the
Swiss editorial design and fixed the interactions directly.

- `/judge` tabs now use the ARIA tabs pattern with manual activation, roving
  focus, Arrow Left/Right, Home/End, and valid `aria-controls`.
- Gates and relay panels now use semantic `<table>` markup.
- JSON dossier preview uses `react-json-view-lite` at about 2.2 kB gzip and
  renders the exact payload exported by `Export JSON`.
- Twilio volume levels no longer enter React state. One `requestAnimationFrame`
  loop reads a ref and writes CSS custom properties. Bars use
  `transform: scaleY()`.
- The volume meter is decorative to assistive technology, has one
  transition-only status line, a freeze control, and a 4 Hz reduced-motion cap.
- Transcript auto-scroll now follows only when the reader is within 48 px of the
  bottom. Otherwise `Jump to latest` shows the pending turn count.
- The `/docs` TwiML block has a filename header and a real clipboard copy button
  with a polite live region and honest success or failure states.

### 2.4 ROTARY-04 series instrument

The mascot was integrated as a series instrument and printer's mark, not as a
companion inside the call.

- Landing Mechanism band: 16:9 plate with copy on the left and the subject on
  the right, matching the source frame composition.
- Motion is user initiated only. A `PLAY` button mounts the 960x540 H.264 loop
  after click. A visible `PAUSE` button is always present while motion is
  available.
- Reduced motion and Save-Data keep the still and do not request the video.
- Pause persists in `sessionStorage`.
- Offscreen and hidden tabs pause playback.
- Video errors revert to the still and hide the control.
- Ending dossier has a small 1:1 colophon with status-specific copy:
  - `CASE ARCHIVED / ROTARY-04`
  - `CASE PROJECTED / ROTARY-04`
  - `ENDING NOT DELIVERED / ROTARY-04`
- `/docs` has one text line:
  `ROTARY-04 / SERIES INSTRUMENT / NOT IN THE CALL PATH`
- Assets are committed under `public/assets/mascot/`. The 39 MB source kit is
  gitignored. Provenance is recorded in `public/assets/mascot/PROVENANCE.md`.
- Shipped mascot assets:
  - `rotary-04-idle-960.mp4`: 287.8 KB, 4.5 s, no audio, BT.709, faststart
  - `rotary-04-plate-16x9.webp`: 31.6 KB, 960x540
  - `rotary-04-idle-960-poster.webp`: 31.6 KB, byte-identical to the plate
  - `rotary-04-plate-1x1.webp`: 35.7 KB, 640x640
  - `rotary-04-cover-1200x675.webp`: 45.6 KB
- Plate and poster were extracted from frame 0 of the final encoded video.
  Measured parity: PSNR 48.39 dB, SSIM 0.9937.
- Known residual: the crossfade loop has a one-frame seam difference, which is
  visually minor but measurable.

### 2.5 Deployment research and Railway

The app needs one always-on container, a persistent SQLite volume, and a
long-lived WebSocket for Twilio ConversationRelay. Most free serverless hosts
cannot do this without a rewrite.

- Vercel Hobby cuts functions at 300 seconds and has no durable disk.
- Render Free has no persistent disk and spins down.
- Railway Free was selected as the no-credit-card primary:
  - $5 monthly usage credit
  - 0.5 GB RAM
  - 0.5 GB volume
  - WebSocket support
  - sleeps after 5 to 10 minutes without outbound traffic
  - no custom domain on Free container services
  - likely US region
- Northflank Sandbox is documented as the more reliable fallback when a card
  is available: $20 monthly allowance, 1 GB RAM, 1 GiB volume, always on,
  Singapore region.
- Fly.io remains the existing paid fallback.

Deployment changes:

- `railway.toml` configures the Dockerfile builder and `/api/health` check.
- `deploy/railway.env.example` lists non-secret Railway variables.
- `docs/DEPLOYMENT_RAILWAY.md` is the full runbook.
- Port contract was fixed so Railway's injected `PORT` works:
  - `PUBLIC_PORT`: platform `PORT`, else `PUBLIC_PORT`, else 8080
  - `APP_PORT`: internal Next.js port, default 3000
  - `RELAY_PORT`: internal relay port, default 8081
- Caddy, Next, and the relay now use those separate ports.
- Docker was tested at 512 MB RAM:
  - idle around 190 to 197 MB
  - around 275 MB after simulation load
  - no OOM in the simulation test
- Docker was tested with `PORT=8092`:
  - Caddy on 8092
  - Next on 3000
  - relay on 8081
  - `/api/health` 200
  - `/ws?role=judge` returned `hello`
  - `/twiml/voice` returned `applicationReconnect="true"`
- The Railway deployment is live at:
  https://off-by-one-production.up.railway.app

### 2.6 LLM provider changes

- Research confirmed `gemini-2.5-flash` is deprecated and requests route to
  `gemini-3.5-flash-lite` since 2026-12-01.
- Default Gemini model was updated to `gemini-3.5-flash-lite`, which has a
  free tier in Google AI Studio with no billing required. Free tier content may
  be used by Google to improve products, and rate limits apply.
- OpenAI `gpt-4o-mini` is optional and paid. It requires prepaid billing, with
  a $5 minimum. Leaving `OPENAI_API_KEY` empty avoids OpenAI billing.
- Added an OpenAI-compatible provider for runcomputer:
  - endpoint: `https://api.runcomputer.id/v1/chat/completions`
  - model: `deepseek-v4.1-flash-1214-free`
  - primary when `RUNCOMPUTER_API_KEY` is set
- Provider order is now:
  1. runcomputer
  2. Gemini 3.5 Flash-Lite
  3. OpenAI `gpt-4o-mini` (optional)
  4. deterministic mock
- Only `delta.content` from runcomputer SSE is spoken. Its
  `reasoning_content` field is ignored for TTS.
- Verified live through the app: `llmMode: "runcomputer"` and a simulated turn
  returned an in-character Mira reply.
- The runcomputer key is not committed. It must remain in Railway Variables.

### 2.7 Twilio status and remaining gate

The Twilio side is prepared in code but not yet live.

- A $25 Twilio hackathon promo has been requested.
- Trial accounts cannot use ConversationRelay. The account must be upgraded.
- The Predictive and Generative AI/ML Features Addendum must be accepted under:
  Communications > Voice > Settings > Privacy & Security.
- A voice-capable US or Canada local number must be purchased after upgrade.
- The Twilio number and TwiML App Voice URL must both point to:
  `https://off-by-one-production.up.railway.app/twiml/voice` with method POST.
- Required Railway secrets:
  - `TWILIO_ACCOUNT_SID`
  - `TWILIO_AUTH_TOKEN`
  - `TWILIO_API_KEY`
  - `TWILIO_API_SECRET`
  - `TWILIO_TWIML_APP_SID`
  - `TWILIO_PHONE_NUMBER`
  - `TWILIO_VOICE_ID`
  - `SESSION_COOKIE_SECRET`
  - `JUDGE_ACCESS_KEY`
  - `JUDGE_PIN`
- As of the 2026-12-21 live check, Twilio credentials in Railway were still
  placeholders:
  - `twilioConfigured: false`
  - `/api/twilio/pstn` returns `{"status":"unprovisioned"}`
  - a minted browser token previously had a `REPLACE_ME` issuer
- Commit `6b44159` now rejects placeholder or malformed Twilio SIDs, tokens,
  API keys, App SIDs, and phone numbers, so the app will not report live mode
  until real values are present.
- Twilio ConversationRelay WebSocket handshake signature validation is still a
  known security gap. Twilio sends `X-Twilio-Signature` on the handshake; the
  relay does not validate it yet.

---

## 3. Verification summary

| Check | Result |
| --- | --- |
| `npm run typecheck` | Clean |
| `npm test` | 337 passed, 28 files |
| `npm run build` | Passing |
| `node scripts/check-contrast.mjs` | PASS |
| `node scripts/check-tokens.mjs` | PASS |
| `node --check scripts/start-all.mjs` | OK |
| Docker image build | Passing, about 271 MB |
| Docker 512 MB test | No OOM; about 190 to 275 MB |
| Docker port test with `PORT=8092` | Caddy 8092, Next 3000, relay 8081 |
| Live Railway `/api/health` | 200, db ok, relay configured |
| Live Railway pages | `/`, `/docs`, `/judge` all 200 |
| Live Railway WebSocket | `hello` received |
| Live Railway LLM | `llmMode: "runcomputer"` |
| Live Railway simulate turn | In-character Mira reply |
| Live Railway PSTN | Unprovisioned |
| Live Railway Twilio runtime | `twilioConfigured: false` |

---

## 4. Submission readiness

| Requirement | Status |
| --- | --- |
| Public code repository | Ready |
| Open source license at top | Ready, MIT detected by GitHub |
| Track 2 Voice-First NPC | Ready |
| Working live voice agent | Blocked on real Twilio credentials and number |
| Hosted app URL | Live at Railway |
| Zero login wall | Ready for browser flow |
| Phone number for judges | Not provisioned |
| Demo video under 3 minutes | Not recorded |
| Public YouTube video URL | Not set |
| Devpost description fields | Drafted in `docs/DEVPOST_CHECKLIST.md`; URLs and numbers still placeholders |
| Architecture write-up | Ready in `/docs` and repo docs |
| Testing instructions | Drafted; judge key and number still placeholders |
| App must stay live through judging | Requires Railway credit and Twilio balance monitoring |

---

## 5. Known risks and residual gaps

1. Twilio is not live yet. ConversationRelay requires an upgraded account and
   the AI/ML addendum.
2. Railway Free has 0.5 GB RAM and 0.5 GB volume, sleeps after idle periods,
   and stops service when the $5 monthly credit is exhausted. Live LLM and TTS
   memory use has not been measured on Railway.
3. The free Railway region is likely US, which adds latency compared with the
   Singapore Twilio edge.
4. The Twilio promo expires on 2027-01-25 17:00 PT, before judging ends on
   2027-02-16. Check the Twilio balance and number renewal before judging.
5. WebSocket handshake signature validation is not implemented.
6. Rate limiting is in-memory per process and resets on restart. There is no
   durable global 50 calls per day cap.
7. Live Twilio, Gemini, OpenAI, and TTS provider failover have not been verified
   end to end. runcomputer was verified live.
8. No Playwright or automated axe suite is installed. The browser QA was manual
   plus unit and integration tests.
9. The ROTARY-04 idle loop has a measurable one-frame loop seam. The still and
   first video frame match.
10. The runcomputer API key must be rotated or revoked when it is no longer
    needed. It must never be committed.

---

## 6. Immediate next steps

1. Redeem the $25 Twilio promo and upgrade the account.
2. Accept the Predictive and Generative AI/ML Features Addendum in Twilio
   Console.
3. Buy a voice-capable US or Canada local number.
4. Set the number Voice URL and the TwiML App Voice URL to
   `https://off-by-one-production.up.railway.app/twiml/voice`, method POST.
5. Create a Twilio API key and copy the SID and secret.
6. Replace all placeholder Twilio values in Railway Variables:
   account SID, auth token, API key, API secret, TwiML App SID, phone number,
   voice ID, plus a real `SESSION_COOKIE_SECRET`, `JUDGE_ACCESS_KEY`, and
   `JUDGE_PIN`.
7. Redeploy and verify:
   - `/api/twilio/pstn` returns `provisioned`
   - runtime shows `twilioConfigured: true`
   - `/api/twilio/token` returns a real token
   - a PSTN call answers with Mira
   - browser `/call` works with the Voice SDK
   - `/ws?role=judge` stays connected during the call
8. Record the demo video under 3 minutes, public on YouTube, with a live call
   visible in the first 10 to 15 seconds.
9. Fill every Devpost field with the final Railway URL, PSTN number, judge key,
   YouTube URL, and testing instructions.
10. Submit by 2027-01-19, leaving buffer before the 2027-01-26 deadline.
11. Keep the Railway service and Twilio number alive through 2027-02-16.

---

## 7. Commit log from this session

```text
6b44159 fix: reject placeholder Twilio credentials before reporting live mode
e589d27 feat: add runcomputer OpenAI-compatible LLM provider as primary
8f41f07 docs: include free-tier Gemini model in Railway env template
d05e5a5 chore: move default LLM to Gemini 3.5 Flash-Lite free tier and mark OpenAI fallback optional
f7f8b9c feat: add Railway no-card deploy and platform port contract
75fe29d docs: add Twilio AI addendum, reconnect status, and WebSocket signature gap
a665599 docs: align submission plan with Northflank and Twilio upgrade gate
22eb4d4 chore: prepare Northflank deploy, Twilio reconnect, relay heartbeat, and preflight
c24e22c feat: add ROTARY-04 series instrument with opt-in idle motion
6047115 feat: harden call, dashboard, and docs interactions without a UI kit
05608ae feat: harden TwiML with signatures and To allowlist, add judge Security & Access tab
c849f87 docs: reconcile callback and judge access threat notes
0f9dbb5 docs: signed session access, PSTN judge unlock, and API rate limits
3470c38 feat: signed session cookies, PSTN judge access, and API rate limits
00b8c32 fix: final call-state copy, judge codec, PSTN caveats, and kit exclusions
```

---

## 8. Reference docs

- `README.md` - overview, quickstart, routes, env names, cost model
- `docs/DEPLOYMENT_RAILWAY.md` - primary no-card deploy runbook
- `docs/DEPLOYMENT_NORTHFLANK.md` - paid-card fallback runbook
- `docs/DEPLOYMENT.md` - Fly.io runbook and host notes
- `docs/TWILIO_SETUP.md` - number, TwiML App, Conversation Relay, AI addendum
- `docs/DEVPOST_CHECKLIST.md` - submission fields, testing instructions, risks
- `docs/PRD.md` - product requirements and acceptance criteria
- `docs/ARCHITECTURE.md` - system architecture and module map
- `docs/SECURITY.md` - threat model and security controls
- `docs/MASCOT.md` - ROTARY-04 placement and motion policy
- `public/assets/mascot/PROVENANCE.md` - asset provenance and derivative list
- `railway.toml` - Railway build and health check
- `deploy/railway.env.example` - Railway non-secret variables

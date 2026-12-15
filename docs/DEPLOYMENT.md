# Off by One - Deployment Runbook

> **Host note:** Railway Free is the primary no-credit-card host: 0.5 GB RAM
> and a 0.5 GB volume, sleeps after 5 to 10 minutes idle, a $5 monthly usage credit
> that stops the service when exhausted, no custom domain, likely US region,
> and tested at 512 MB with a 275 MB simulation only, not a live deploy. See
> `docs/DEPLOYMENT_RAILWAY.md`. Northflank (Sandbox allowance, always-on
> instance, persistent volume, WebSockets, `asia-southeast`) is the more
> reliable fallback when a card is available; see
> `docs/DEPLOYMENT_NORTHFLANK.md`. The rest of this document is the Fly.io
> runbook, which remains a working paid fallback.

**Status:** written against the D9 architecture (one container, Caddy, one
SQLite volume). The container image has **not** been built or run in this
environment; treat the first `fly deploy` as a rehearsal and fix anything the
build surfaces before inviting judges.

**Related:** `docs/DECISIONS.md` D6 (simulation mode), D9 (single container),
D10 (persisted rate limits), `docs/ROADMAP.md` W7 and section 6.

---

## 1. What runs in the container

```text
Internet / Twilio
      |
      v  :8080 (public, HTTP; TLS terminated by Fly)
   Caddy
      |-- /ws* -------------> relay  127.0.0.1:8081
      |-- everything else --> Next   127.0.0.1:3000

   /data/off-by-one.db      SQLite (WAL)
   /data/metrics.jsonl      telemetry
```

`scripts/start-all.mjs` starts Next, the relay and Caddy, prefixes their logs,
and forwards SIGTERM so Fly can stop the machine cleanly. The only public port
is 8080.

The app name in `fly.toml` (`off-by-one`) is a placeholder. If Fly says the name
is taken, pick another and update `app`, `PUBLIC_BASE_URL` and `RELAY_WS_URL`.
Every command below uses `off-by-one`; substitute your name consistently.

---

## 2. Prerequisites

- `flyctl` installed and logged in: `fly auth login`.
- A Twilio account with the Voice JS SDK credentials and at least one phone
  number.
- Gemini and OpenAI API keys.
- This repo checked out locally, with `fly.toml`, `Dockerfile` and
  `Caddyfile` present.
- Choose a primary region. `sin` (Singapore) is set in `fly.toml`; the volume
  must be created in the same region.

---

## 3. Create the app

```bash
fly apps create off-by-one --org personal
```

If that name is unavailable, choose another and edit `fly.toml` first:

```bash
fly apps create off-by-one-<your-suffix> --org personal
```

Do not use `fly launch`; the repo already ships `fly.toml` and the Dockerfile.

---

## 4. Create the volume

SQLite and `metrics.jsonl` live on one volume mounted at `/data`.

```bash
fly volumes create obo_data --region sin --size 1 --yes
```

- The region must match `primary_region`.
- One volume, one machine. Do not scale to two machines: two writers on one
  SQLite file is exactly what D9 avoids, and a second machine gets a different
  volume.
- The container runs as root because Fly mounts the volume root-owned. If you
  later add a non-root user, you must chown `/data` in an entrypoint.

---

## 5. Set secrets

Secrets are never committed. `fly secrets set` restarts the app when it
finishes, which is fine before the first deploy.

```bash
fly secrets set --app off-by-one \
  TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
  TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
  TWILIO_API_KEY=SKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
  TWILIO_API_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
  TWILIO_TWIML_APP_SID=APxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
  TWILIO_PHONE_NUMBER=+15551234567 \
  TWILIO_VOICE_ID=<elevenlabs-voice-id-or-twilio-voice-name> \
  TWILIO_VALIDATE_SIGNATURE=1 \
  TWILIO_ALLOWED_TO_PREFIXES=+1,+44,+61,+65,+62 \
  GEMINI_API_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx \
  OPENAI_API_KEY=<your-openai-key> \
  SESSION_COOKIE_SECRET=<long-random-value> \
  JUDGE_ACCESS_KEY=<judge-key> \
  JUDGE_PIN=<six-digit-pin> \
  PUBLIC_BASE_URL=https://off-by-one.fly.dev \
  RELAY_WS_URL=wss://off-by-one.fly.dev/ws \
  SIMULATION_MODE=0
```

Notes:

- `PUBLIC_BASE_URL` is used inside TwiML, so it must be the public HTTPS origin
  with no trailing slash.
- `RELAY_WS_URL` must be `wss://`, end in `/ws`, and have no trailing slash.
  Twilio appends `?session=...` itself.
- `SIMULATION_MODE=0` turns on live providers. Use `1` only for a
  credential-free demo; the UI labels simulated calls.
- `TWILIO_TWIML_APP_SID` is the TwiML app used by browser calls. Its Voice URL
  should also be `https://off-by-one.fly.dev/twiml/voice`.
- `JUDGE_PIN` gates outbound PSTN callbacks. Set it before the app is public.
- `JUDGE_ACCESS_KEY` gates PSTN session inspection. It falls back to `JUDGE_PIN`
  when empty; set both if you want independent rotation.
- `SESSION_COOKIE_SECRET` signs the `obo_session` and `obo_judge` cookies. Use a
  long random value. The development fallback is public and insecure. Rotating
  this secret invalidates every issued cookie.
- `PUBLIC_BASE_URL` must be the HTTPS origin for cookies to receive the `Secure`
  flag.
- `TWILIO_VALIDATE_SIGNATURE=1` requires a valid `X-Twilio-Signature` on
  `/twiml/voice` and `/twiml/after` whenever `TWILIO_AUTH_TOKEN` is set. Invalid
  or missing signatures return `403`. Set it to `0` only for local debugging.
- `TWILIO_ALLOWED_TO_PREFIXES` is the comma-separated E.164 prefix allowlist for
  outbound `To` values. Defaults to `+1,+44,+61,+65,+62` (US/CA, GB, AU, SG, ID).
  Keep it in sync with the Twilio geo permissions.

Verify without printing values:

```bash
fly secrets list --app off-by-one
```

---

## 6. Deploy

```bash
fly deploy --app off-by-one --ha=false
```

`--ha=false` keeps a single machine, which the SQLite design requires. The
build is multi-stage: `npm ci`, `npm run build`, then a runner image with the
Caddy 2.8 binary, the built app and Node 22.

Watch the build and the first boot:

```bash
fly logs --app off-by-one
```

Expected boot lines include `[start-all] starting next`, `[relay] listening on
ws://localhost:8081`, and Caddy serving on `:8080`.

---

## 7. Verify health

```bash
curl -fsS https://off-by-one.fly.dev/api/health
```

Expected body (values vary):

```json
{"ok":true,"service":"off-by-one","db":"ok","relay":"configured","uptimeSeconds":12}
```

- HTTP 200 and `db: "ok"` means the volume is mounted and SQLite opened.
- HTTP 503 or `db: "error"` means the volume is missing, not writable, or the
  database path is wrong. Check `fly volumes list` and `fly logs`.
- `relay: "unchecked"` means `RELAY_WS_URL` was not set; fix the secret.

Also confirm the platform healthcheck:

```bash
fly checks list --app off-by-one
```

Container-level check:

```bash
fly ssh console --app off-by-one -C "node scripts/healthcheck.mjs http://127.0.0.1:8080/api/health"
```

---

## 8. Point Twilio at the app

### 8.1 Inbound PSTN number

Twilio Console > Phone Numbers > Manage > Active numbers > your number >
Configure:

- **A call comes in:** Webhook
- **URL:** `https://off-by-one.fly.dev/twiml/voice`
- **HTTP method:** POST

The route returns TwiML with the Conversation Relay `<Connect>` and the
`RELAY_WS_URL` WebSocket, so a call to the number lands in the relay.

### 8.2 Browser calls

Create (or reuse) a TwiML App under Voice > TwiML > TwiML Apps:

- **Voice URL:** `https://off-by-one.fly.dev/twiml/voice`
- **Method:** POST

Put its SID in `TWILIO_TWIML_APP_SID`. The browser token route mints a Voice
grant for `client:web_<uuid>`; the relay reads the same session key.

### 8.3 Smoke test

1. Open `https://off-by-one.fly.dev/`.
2. Press **Pick Up** and speak one line.
3. Open `https://off-by-one.fly.dev/judge` and confirm the dashboard panels,
   including the transcript and memory nodes, update within a couple of seconds.
4. Call the PSTN number from a phone and confirm Mira answers with the chapter
   opening line.

If audio connects but there is no reply, the WebSocket leg is the suspect: see
section 9.

---

## 9. Verify `/ws` with a WebSocket client

The judge feed announces itself with a `hello` frame. From the repo root (so
`ws` resolves from `node_modules`):

```bash
npx --yes wscat -c "wss://off-by-one.fly.dev/ws?role=judge"
```

Expected first message:

```json
{"type":"hello","role":"judge"}
```

Press Ctrl+C to close. If the handshake fails:

- `curl -i https://off-by-one.fly.dev/ws` should not return a Caddy 404; it
  should fail the upgrade, not the route.
- Confirm Caddy is running and that `handle /ws*` is ahead of the catch-all.
- Confirm the relay is listening on 8081 (`fly logs`, look for the relay line).
- Confirm `RELAY_WS_URL` starts with `wss://` and ends with `/ws`.

A full relay smoke test (setup, prompt, judge broadcast, SQLite writes) can run
against a local port with `scripts/smoke-relay.mjs`; see the header of that
file.

---

## 10. Billing, credit and the $15 trigger

Live calls cost money and a dead balance kills the demo.

- **Dec 12:** request the $25 Twilio promo credit.
- **By Jan 24:** top up at least **$20** (Billing > Add funds) so judging
  through Feb 16 has headroom.
- **Usage trigger:** Billing > Usage triggers > create a trigger at **$15** that
  emails the operator. Treat it as a warning, not a budget.
- Keep Google Neural2 as the TTS fallback so an ElevenLabs quota stop does not
  take the voice down.
- Fly cost is small at one shared-CPU machine and a 1 GB volume, but confirm the
  plan covers the judging window.

---

## 11. Logs and diagnosis

```bash
fly logs --app off-by-one                      # live tail, all processes
fly status --app off-by-one                    # machines and checks
fly machine list --app off-by-one
fly ssh console --app off-by-one               # shell inside the machine
```

Log prefixes from the supervisor: `[next]`, `[relay]`, `[caddy]`,
`[start-all]`. Use them to separate an app failure from a proxy failure.

Common failures:

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| 503 from `/api/health`, `db:error` | `/data` not mounted or not writable | `fly volumes list`, re-check `[[mounts]]` |
| 502 from Caddy | Next on 3000 not up | `fly logs`, check the Next boot error |
| `/ws` closes immediately | relay not listening on 8081 | confirm `RELAY_PORT=8081` and relay logs |
| TwiML call has no audio | wrong `RELAY_WS_URL` or TLS | must be `wss://.../ws`, no trailing slash |
| Container restarts in a loop | a child exits non-zero | read the prefixed log line before the restart |
| `SIMULATION_MODE` still on | secret not set or stale machine | `fly secrets list`, redeploy |
| Build fails fetching Google Fonts | font download blocked in the builder | bundle fonts locally (ROADMAP W9-3) or retry the build |
| Deploy fails on the volume | volume region differs from `primary_region` | create the volume in `sin` or change both |

---

## 12. Rollback

List releases, newest last:

```bash
fly releases --app off-by-one
```

Roll back to a previous release:

```bash
fly releases rollback <version> --app off-by-one
```

Or pin a known image:

```bash
fly deploy --app off-by-one --image registry.fly.io/off-by-one:deployment-<id>
```

The database schema is additive and lives on the volume, so an image rollback
does not erase sessions. If a bad release wrote malformed rows, restore the
backup in section 13 instead.

---

## 13. Backup and restore `/data/off-by-one.db`

Back up before every judging session and after any schema change. Copying the
file with `cp` while WAL is hot can miss recent commits; use SQLite's backup
API. All commands run from the repo root.

### 13.1 Create a backup on the volume

```bash
fly ssh console --app off-by-one
```

Inside the machine:

```bash
node -e 'const D=require("better-sqlite3");const db=new D("/data/off-by-one.db");db.backup("/data/off-by-one-backup.db").then(()=>{console.log("backup ok");process.exit(0)}).catch((e)=>{console.error(e.message);process.exit(1)})'
exit
```

### 13.2 Download it

```bash
fly ssh sftp get /data/off-by-one-backup.db ./off-by-one-backup-2027-01-24.db --app off-by-one
```

`fly ssh sftp get` never overwrites a local file, so use a new dated name each
time. Keep dated copies outside the repo (the `*.db` pattern is gitignored
anyway). Also back up `metrics.jsonl` the same way if you need the latency
history.

### 13.3 Restore

`fly ssh sftp put` refuses to overwrite an existing remote file, so upload the
backup under a new name, copy it over the live database, then restart the app
so Next and the relay reopen the restored file.

```bash
fly ssh sftp put ./off-by-one-backup-2027-01-24.db /data/off-by-one-restore.db --app off-by-one
fly ssh console --app off-by-one
```

Inside the machine:

```bash
node -e 'const fs=require("fs");for(const f of ["/data/off-by-one.db-wal","/data/off-by-one.db-shm"]){try{fs.rmSync(f)}catch{}}fs.copyFileSync("/data/off-by-one-restore.db","/data/off-by-one.db");fs.rmSync("/data/off-by-one-restore.db");console.log("restored")'
exit
```

Then restart the machine so both processes reopen the new file:

```bash
fly apps restart --app off-by-one
fly checks list --app off-by-one
```

The copy happens while Next and the relay still hold the old file, so do this
outside a judging or demo window. The restart is what makes the restore take
effect. Check `/api/health` and one judge session before announcing recovery.
If the volume itself is lost, create a new volume and reseed chapters from the
judge dashboard; judge presets are reproducible even when memories are not.

---

## 14. Local Docker

Build and run the same image locally. The first build compiles
`better-sqlite3` and the Next bundle, so give it a few minutes.

```bash
docker build -t off-by-one .
docker run --rm --name obo \
  -p 8080:8080 \
  -e SIMULATION_MODE=1 \
  -v obo-data:/data \
  off-by-one
```

Verify from another shell:

```bash
curl -fsS http://127.0.0.1:8080/api/health
docker logs -f obo
```

- `SIMULATION_MODE=1` runs the whole state machine without Twilio or LLM keys.
- The named volume `obo-data` keeps `/data/off-by-one.db` between containers.
- Caddy binds `PUBLIC_PORT` inside the image, which is the platform `PORT` when one is injected and 8080 otherwise. Only the published port changes.
- Stop with `docker stop obo`. The supervisor forwards SIGTERM, so the exit is
  clean, not a forced kill.

Debugging shortcuts on a host with a production build:

```bash
npm run build
SKIP_CADDY=1 APP_PORT=3000 RELAY_PORT=8081 node scripts/start-all.mjs   # Next + relay only
node scripts/healthcheck.mjs http://127.0.0.1:3000/api/health
```

`SKIP_RELAY=1` starts Next plus Caddy when you only want to test the proxy.

---

## 15. Railway alternative

Railway Free is now the primary no-credit-card host. It can run the same image
with the same volume contract. The dedicated runbook with the current limits and
caveats is `docs/DEPLOYMENT_RAILWAY.md`. Northflank is the more reliable
fallback when a card is available, and Fly remains the paid fallback. Run one
platform at a time, never two against the same judge instructions.

1. New Project > Deploy from GitHub repo. Railway detects the `Dockerfile`.
2. Add a volume and mount it at `/data`.
3. Add the same variables as section 5, using the Railway domain:
   `PUBLIC_BASE_URL=https://<app>.up.railway.app` and
   `RELAY_WS_URL=wss://<app>.up.railway.app/ws`, plus `SIMULATION_MODE=0`.
4. Settings > Networking > Generate Domain. Set the target port to `8080`.
5. Set the healthcheck path to `/api/health` with a 5 second timeout.
6. Keep exactly one replica. A second replica gets its own volume and diverges
   from the first.
7. Railway's edge terminates TLS, so Caddy keeps speaking plain HTTP on 8080.
8. Point the Twilio Voice URL at `https://<app>.up.railway.app/twiml/voice` and
   re-run sections 7 and 9.

Railway Free has 0.5 GB RAM and a 0.5 GB volume, sleeps after 5 to 10 minutes
idle, and stops the service when the $5 monthly usage credit is exhausted. The first
call after idle is slow; test the cold start and use Northflank with a card, or
stay on Fly, if the wake time is too high for Twilio's 15 second webhook budget.
A 512 MB run with a 275 MB simulation has been tested, not a live deploy.

---

## 16. Rename checklist

If `off-by-one` is taken, change all of these together:

- [ ] `fly.toml`: `app = "..."`
- [ ] `PUBLIC_BASE_URL=https://<app>.fly.dev`
- [ ] `RELAY_WS_URL=wss://<app>.fly.dev/ws`
- [ ] Twilio phone number Voice URL
- [ ] Twilio TwiML App Voice URL
- [ ] `README.md` and Devpost copy (outside this runbook)

Then redeploy and repeat sections 7 and 9.

---

## 17. Pre-judging checklist

- [ ] `https://<app>.fly.dev/api/health` returns 200 with `db: "ok"`.
- [ ] `/` loads, `/call` starts a call, and `/judge` shows live updates.
- [ ] PSTN number answers and reaches `/twiml/voice`.
- [ ] `wss://<app>.fly.dev/ws?role=judge` returns the `hello` frame.
- [ ] `JUDGE_PIN` is set and a callback without it is rejected.
- [ ] Twilio balance is above the $15 trigger and topped up for the window.
- [ ] A fresh `/data` backup exists outside Fly.
- [ ] `fly logs` shows no repeating restarts for 24 hours.
- [ ] `RELAY_WS_URL` and `PUBLIC_BASE_URL` match the deployed host exactly.

# Off by One on Railway

**Status:** deployment prep and runbook. Nothing here has been applied to a live
Railway account. Treat the first deploy as a rehearsal and verify each step in
the Railway dashboard.

**Related:** `railway.toml`, `deploy/railway.env.example`, `Dockerfile`,
`Caddyfile`, `scripts/start-all.mjs`, `docs/TWILIO_SETUP.md`,
`docs/DEPLOYMENT_NORTHFLANK.md`, `docs/DEPLOYMENT.md`.

---

## 1. Why Railway

Railway is the closest drop-in host for this project on a free plan:

- No credit card is required to start.
- The Free plan includes about $5 of usage per month.
- It supports a persistent volume, which SQLite needs for `/data`.
- It supports WebSockets on the public HTTP port, which the Conversation Relay
  bridge needs at `/ws`.
- It builds the repository `Dockerfile` as is. The container contract does not
  change: Caddy is the only public listener, Next runs internally on `APP_PORT`,
  and the relay runs internally on `RELAY_PORT`.

Caveats, all of which matter for judging:

- 0.5 GB RAM and a 0.5 GB volume. That is 512 MB of memory, not 1 GB.
- The service sleeps after 5 to 10 minutes without outbound traffic and wakes on
  the next inbound request. A cold start in front of a Twilio webhook must stay
  under 15 seconds.
- Usage draws from the $5 monthly credit. When the credit is exhausted the
  service stops until the next cycle. There is no overage without a card.
- No custom domain on the Free plan for container services. The generated
  `*.up.railway.app` hostname is the only public origin.
- The region is likely US. There is no free region close to Singapore, so
  latency to the Twilio edge is higher than on Northflank `asia-southeast`.
- The 512 MB limit was tested at about 275 MB under simulation load. Live LLM
  and TTS traffic may use more. This is not a measured live-call figure.

Use Railway when a card-free host is required. Use Northflank when always-on
behavior and a Singapore region matter more than the card requirement.

---

## 2. Prerequisites

- A Railway account, no card required.
- The GitHub repository `0xshalah/off-by-one` with `main` containing
  `railway.toml`, `Dockerfile`, `Caddyfile`, `scripts/start-all.mjs` and
  `deploy/railway.env.example`.
- A Twilio account that is upgraded out of trial and has accepted the
  ConversationRelay AI/ML addendum. Trial accounts block the relay.
- Local tools for the smoke tests: `curl`, `node`, and the `ws` package already
  installed by the repo. `npx wscat` also works.
- Optional: a custom domain. The Free plan does not offer one on container
  services, so skip this until a paid plan or another host is in use.

Run the local preflight before the first deploy:

```bash
npm run preflight
```

It checks the public URLs, cookie secret, judge key and database path. It does
not contact Railway or Twilio.

---

## 3. Deploy steps

### 3.1 Create the project from GitHub

1. In Railway, choose **New Project**, then **Deploy from GitHub repo**.
2. Authorize the Railway GitHub app for `0xshalah/off-by-one` if prompted.
3. Select the repository and the `main` branch.
4. Let Railway create one service. Do not add a second service or a second
   replica. Two containers would each hold their own SQLite file.

### 3.2 Confirm the Dockerfile build

1. Railway normally detects `Dockerfile` at the repository root and the
   `railway.toml` build block.
2. If the build settings show a language builder instead, open
   **Settings > Build** and set:
   - Builder: `Dockerfile`
   - Dockerfile path: `Dockerfile`
3. Leave the start command empty. The image `CMD` runs
   `scripts/start-all.mjs`, which starts Next, the relay and Caddy together.

### 3.3 Confirm the public port

1. Open **Settings > Networking** and choose **Generate Domain**.
2. Railway targets the service port from its injected `PORT`, normally `8080`.
   Set the target port to `8080` if the UI asks for one.
3. Do not create a `PORT` service variable. Railway owns it. The container reads
   it as `PUBLIC_PORT` for Caddy, keeps Next on `APP_PORT=3000` and the relay on
   `RELAY_PORT=8081`.
4. In the deploy log, confirm a line like
   `[start-all] ports: public=8080 (Caddy) app=3000 (Next) relay=8081 (relay)`.

If the domain is generated before the first successful deploy, that is fine. The
hostname does not change when you redeploy.

### 3.4 Create the volume

1. Open the service, then **Data** or **Volumes**, and add a volume.
2. Size: `0.5` GB, the Free plan maximum.
3. Mount path: `/data`.
4. Keep the service in one region. A volume cannot move between regions; changing
   region means recreating the volume and the service.

Create the volume before the first boot if possible. If it is added after the
container has already created a database on the container filesystem, restart
the service once so SQLite is created inside `/data`.

### 3.5 Add variables and secrets

1. Copy every key from `deploy/railway.env.example` into the service
   **Variables** tab.
2. Replace `REPLACE_ME` in `PUBLIC_BASE_URL` and `RELAY_WS_URL` after step 3.7.
3. Add the secrets through the same Variables tab, never in git and never in
   the example file:
   - `TWILIO_ACCOUNT_SID`
   - `TWILIO_AUTH_TOKEN`
   - `TWILIO_API_KEY`
   - `TWILIO_API_SECRET`
   - `TWILIO_TWIML_APP_SID`
   - `TWILIO_PHONE_NUMBER`
   - `TWILIO_VOICE_ID`
   - `TOKENROUTER_API_KEY` (primary LLM; optional if you use Gemini instead)
   - `GEMINI_API_KEY` (free-tier fallback; optional)
   - `OPENAI_API_KEY` (optional paid fallback; leave unset to avoid billing)
   - `SESSION_COOKIE_SECRET`
   - `JUDGE_ACCESS_KEY`
   - `JUDGE_PIN`

`SESSION_COOKIE_SECRET` must be a long random value, 32 bytes or more. Generate
one with `openssl rand -hex 32` and paste it into Railway. Never deploy the
development fallback. `JUDGE_ACCESS_KEY` or `JUDGE_PIN` must be set, or judge
unlock returns 503.

Keep `SIMULATION_MODE=1` for the first deploy. It runs the full experience
without provider credentials.

### 3.6 Deploy

1. Trigger **Deploy** if Railway has not started automatically.
2. Watch the build log. The native `better-sqlite3` build is the slow step. A
   full build may take several minutes on the free builder.
3. When the healthcheck passes, open the generated hostname. `/api/health` should
   return `ok` and `db` set to `ok`.
4. If the healthcheck fails, confirm the volume is mounted at `/data` and that
   `DATABASE_PATH=/data/off-by-one.db`, then redeploy.

Do not flip `SIMULATION_MODE` to `0` yet. First confirm the container is healthy
and the public URLs are correct.

### 3.7 Set the public URLs and redeploy

1. Copy the generated hostname, for example
   `off-by-one-production.up.railway.app`.
2. Set:
   - `PUBLIC_BASE_URL=https://<host>`
   - `RELAY_WS_URL=wss://<host>/ws`
3. Use no trailing slash on either value.
4. Railway normally redeploys when variables change. If it does not, use
   **Deploy > Redeploy**.
5. Confirm `/api/health` still reports `relay: "configured"`. That field is set
   from `RELAY_WS_URL`, not from a live socket check.

---

## 4. Twilio setup

Do this only after the healthcheck passes and the public URLs are final.

1. In the Twilio console, open the phone number used for the demo.
2. Set **A call comes in** to Webhook:
   - URL: `https://<host>/twiml/voice`
   - Method: `POST`
3. Open the TwiML App used by the browser SDK and set its Voice URL to the same
   `https://<host>/twiml/voice`, method `POST`.
4. Check for typos against the Railway hostname. Both URLs must be HTTPS, must
   match the deployed host, and must have no trailing slash. A trailing slash
   changes the signature the app validates and breaks the webhook check.
5. Set `TWILIO_VALIDATE_SIGNATURE=1` and confirm `TWILIO_AUTH_TOKEN` is present,
   otherwise signature validation cannot run.
6. If the Railway hostname ever changes, update the number Voice URL, the TwiML
   App Voice URL, `PUBLIC_BASE_URL` and `RELAY_WS_URL` together, then restart.

Do not point Twilio at both Railway and Northflank at the same time. Two
deployments would accept webhooks and split sessions unpredictably.

---

## 5. Sleep behavior and cold start

Railway sleeps a service after 5 to 10 minutes without outbound traffic.

- An inbound Twilio webhook wakes the service. The first call after idle
  therefore pays the cold start before TwiML is returned.
- Keep the cold start under 15 seconds. Twilio abandons a webhook that takes too
  long. Measure it by waiting for the service to sleep, then requesting
  `/api/health` and timing the first response.
- If the cold start is too slow, send one request to `/api/health` a minute
  before a scheduled demo call to warm the container. Do not keep a permanent
  poller running during judging unless you accept the credit cost.
- The judge dashboard opens a WebSocket that counts as activity. Close the
  dashboard when you are not testing, or the service stays awake and burns
  credit.
- The relay heartbeat also keeps the connection alive while the dashboard is
  open. That is expected, not a leak.

Do not use a keep-warm ping as a substitute for testing the cold path. Judges
may dial after an idle period, so the wake path is the one that has to work.

---

## 6. Credit behavior

The Free plan gives about $5 of usage per month with no card on file.

- $5 covers roughly 500 MB of RAM around the clock. CPU and egress draw from the
  same credit, so a busy build or a long dashboard session shortens the runway.
- When the credit is exhausted, the service stops until the next cycle. It does
  not silently bill an overage.
- Set a usage alert in the Railway account settings if the plan exposes one, so
  the service does not stop in the middle of judging without warning.
- Watch the usage graph after the first deploy. A single container, one volume
  and light demo traffic should fit, but rebuilds and WebSocket sessions are not
  free.
- Twilio is billed separately. ConversationRelay is about $0.07 per minute and
  the phone number is about $1.15 per month.

Treat the $5 as a hard demo budget: one container, no extra services, no
background pollers, dashboard closed between tests.

---

## 7. Memory

The Free plan caps the service at 0.5 GB, or 512 MB.

- The image was measured at about 197 MB idle and about 275 MB under simulation
  load inside a 512 MB limit. Treat that as a simulation result, not a live-call
  guarantee.
- Live LLM and TTS calls, plus a dashboard viewer, can push past 512 MB. A
  container OOM kill shows up as a restart or a 502 from the Railway edge.
- If it OOMs under live traffic, in order:
  1. Close extra dashboard viewers. Each one holds a WebSocket and a React tree.
  2. Run the demo in `SIMULATION_MODE=1` if provider calls are not essential.
  3. Move the demo to Northflank (1 GB) or AWS. Both need a card.
- Do not raise concurrency limits on the Railway edge. The container, not the
  proxy, is the constraint.

---

## 8. Smoke tests

Run these after every deploy, against the generated hostname.

```bash
# 1. Health: expect 200 with ok=true and db="ok"
curl -fsS https://<host>/api/health

# 2. Landing page: expect 200 HTML
curl -fsS -o /dev/null -w "%{http_code}\n" https://<host>/

# 3. Docs page: expect 200 HTML
curl -fsS -o /dev/null -w "%{http_code}\n" https://<host>/docs

# 4. Judge console: expect 200 HTML
curl -fsS -o /dev/null -w "%{http_code}\n" https://<host>/judge
```

WebSocket upgrade over the public port:

```bash
npx wscat -c "wss://<host>/ws?role=judge"
```

Expect the socket to stay open and the relay to send a `hello` message. Send
nothing, then press Ctrl+C. If the upgrade fails, confirm the Railway domain
targets port `8080`, the volume is mounted, and `/ws*` still proxies to the
relay in the `Caddyfile`.

SQLite persistence across a restart:

1. Open `/judge` and create or seed a session, or complete one simulated call.
2. Note the session in the dashboard.
3. Restart the service from Railway without deleting the volume.
4. Reload `/judge` and confirm the session is still listed. If it is gone, the
   volume is not mounted at `/data`, or `DATABASE_PATH` points outside it.

Preflight against the live host:

```bash
PUBLIC_BASE_URL=https://<host> \
RELAY_WS_URL=wss://<host>/ws \
npm run preflight -- --fetch --ws
```

This fetches `/api/health` and opens the relay socket. It never prints secret
values. On PowerShell, set the two variables with `$env:` before the command.

Only after all checks pass, set `SIMULATION_MODE=0` and redeploy, then place one
real test call to the Twilio number. A real call is the only test of the
provider path. Nothing in this runbook claims that call has been made.

---

## 9. Rollback

Railway Free is the card-free option. The other two hosts remain:

- Northflank: `docs/DEPLOYMENT_NORTHFLANK.md`, requires a card. Always-on, 1 GB,
  `asia-southeast`.
- Fly.io: `docs/DEPLOYMENT.md`, requires a card. `fly.toml` is kept in sync with
  the same image and environment contract.

To roll back:

1. Deploy or confirm the fallback host from its runbook.
2. Point the Twilio number Voice URL and the TwiML App Voice URL at the fallback
   hostname.
3. Set `PUBLIC_BASE_URL` and `RELAY_WS_URL` on the fallback host. Leave the
   Railway copies untouched in case you switch back.
4. Copy the SQLite file from the Railway volume if the sessions recorded there
   matter. The platforms do not share storage.
5. Stop the Railway service so it does not consume credit while idle.

Do not run two hosts against the same Twilio number at the same time.

---

## 10. File reference

| File | Purpose |
| --- | --- |
| `railway.toml` | Dockerfile builder, healthcheck path and timeout, restart policy. |
| `deploy/railway.env.example` | Non-secret variables to paste into the Railway Variables tab. |
| `Dockerfile` | One container: Next, relay, Caddy, public port from `PORT`. |
| `Caddyfile` | Routes `/ws*` to the relay and everything else to Next. |
| `scripts/start-all.mjs` | Port contract: `PUBLIC_PORT` from Railway `PORT`, `APP_PORT=3000`, `RELAY_PORT=8081`. |
| `docs/DEPLOYMENT_NORTHFLANK.md` | Fallback runbook with 1 GB and an always-on service. |
| `docs/DEPLOYMENT.md` | Fly.io runbook, also the local Docker notes. |

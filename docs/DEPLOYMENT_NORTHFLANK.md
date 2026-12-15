# Off by One on Northflank

**Status:** deployment prep and runbook. The templates in `deploy/` mirror the
console settings; nothing here has been applied to a live Northflank account.
Treat the first deploy as a rehearsal.

**Related:** `docs/DEPLOYMENT.md` (Fly.io runbook), `Dockerfile`,
`Caddyfile`, `docs/TWILIO_SETUP.md`, `deploy/northflank-service.json`,
`deploy/northflank-volume.json`.

Northflank is the more reliable fallback when a card is available. Railway Free
is the primary no-credit-card host; see `docs/DEPLOYMENT_RAILWAY.md`. Fly.io
remains the existing paid fallback; see section 9.

---

## 1. Why Northflank

- Free Sandbox allowance that is enough for a small always-on demo service. A
  payment method is still required to run outside the strict sandbox limits;
  Railway Free is the no-card option, and this runbook is the more reliable
  fallback when a card is available.
- Always-on instances. No scale-to-zero cold start in front of a judge.
- Persistent volumes attached to the service, which SQLite needs.
- WebSocket support on the public HTTP port, which the Conversation Relay
  bridge needs at `/ws`.
- `asia-southeast` region, close to the Singapore Twilio edge and to the
  expected judges. The Fly runbook uses `sin` for the same reason.

The container is unchanged: Caddy listens on `8080`, proxies `/ws*` to the
relay on `127.0.0.1:8081`, and everything else to Next on `127.0.0.1:3000`.
Northflank terminates TLS in front of the service, so Caddy keeps speaking
plain HTTP.

---

## 2. Cost and resource math

Prices below are the published Northflank rates used for this plan. Confirm
them in the Northflank console before you commit; rates can change. This
section prices the paid fallback, not the primary Railway Free path.

| Item | Setting | Cost |
| --- | --- | --- |
| Compute | `nf-compute-50`, 0.5 vCPU, 1 GB RAM, 1 instance | $12.00 / month |
| Volume | `obo-data`, 1 GiB (1024 MiB), ReadWriteOnce | about $0.12 / month |
| Egress | $0.06 / GB | about $0.06 per 1 GB |
| **Baseline total** | compute plus volume, no egress | **about $12.12 / month** |

The free Sandbox allowance is about $20 for the demo period, so the baseline
leaves roughly $7.88 for egress, rebuilds and slack. A demo that moves a few
gigabytes of audio and dashboard traffic adds cents, not dollars: 5 GB of
egress is about $0.30. Keep the service at one instance so the compute line
does not double.

What 0.5 vCPU and 1 GB buys you: one Next.js server, one relay process and
Caddy, serving a single judge at a time. It is enough for the demo and for a
small number of concurrent dashboard viewers. It is not enough for a public
launch, and it is not meant to be.

---

## 3. Prerequisites

- The GitHub repository `https://github.com/0xshalah/off-by-one` with `main`
  containing the `Dockerfile`, `Caddyfile`, `scripts/start-all.mjs` and this
  `deploy/` directory.
- A Northflank account with a payment method on file. The Sandbox allowance
  covers the baseline, but a card is required before the service can run
  outside the strict sandbox limits.
- A Twilio account that is **upgraded out of trial**. Trial accounts block
  ConversationRelay and restrict outbound calls and number handling.
- Optional: a custom domain. Northflank gives you a `*.code.run` hostname,
  which is fine for the hackathon. A custom domain only changes the two public
  URLs in section 5.
- Local tools for the smoke tests: `curl`, and `npx wscat` or `node` with the
  `ws` package that the repo already installs.

Before you deploy, run the preflight script:

```bash
npm run preflight
```

The script validates the public URLs, cookie secret, judge key, and database
path before deploy. It does not contact Northflank or Twilio.

---

## 4. Deploy steps

### 4.1 Create the project

1. In Northflank, create a project named `off-by-one`.
2. Choose the `asia-southeast` region. The volume must live in the same region
   as the service; changing region later means recreating both.
3. Do not create a second project for staging. One project, one service keeps
   the demo simple and the bill predictable.

### 4.2 Create the service from GitHub

1. In the project, choose **Create Service**, then **Deployment**.
2. Connect GitHub and select `0xshalah/off-by-one`, branch `main`.
3. Build type: **Dockerfile**.
4. Dockerfile path: `/Dockerfile`. Build context: `/`.
5. Do not override the start command. The image's `CMD` runs
   `scripts/start-all.mjs`, which starts Next, the relay and Caddy.
6. Billing plan: `nf-compute-50` (0.5 vCPU, 1 GB RAM).
7. Instances: `1`. Do not scale up; see the ReadWriteOnce caveat in section 10.

### 4.3 Configure the port and health check

1. Add one HTTP port with internal port `8080`, exposed publicly.
2. Health check type HTTP, method `GET`, path `/api/health`.
3. Initial delay `30` seconds, period `15` seconds, timeout `5` seconds,
   failure threshold `3`.
4. Leave TLS to Northflank. The container does not serve certificates.

The matching template values are in `deploy/northflank-service.json`.

### 4.4 Create and attach the volume

1. Create a volume named `obo-data`, size `1024` MiB (1 GiB), access mode
   `ReadWriteOnce`.
2. Mount it at `/data` on the service. This is where SQLite, the WAL files,
   `metrics.jsonl` and backups live.
3. The matching template is in `deploy/northflank-volume.json`.

If you add the volume after the first boot, restart the service once so the
database is created on the volume instead of the container filesystem.

### 4.5 Add environment variables and secrets

Non-secret runtime variables are listed in section 5 and mirrored in the
service template. Add the secret values through the Northflank secrets UI, not
in the JSON files and not in git. At minimum, add these as secrets:

- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_API_KEY`
- `TWILIO_API_SECRET`
- `TWILIO_TWIML_APP_SID`
- `TWILIO_PHONE_NUMBER`
- `TWILIO_VOICE_ID`
- `GEMINI_API_KEY`
- `OPENAI_API_KEY`
- `SESSION_COOKIE_SECRET`
- `JUDGE_ACCESS_KEY`
- `JUDGE_PIN`

`SESSION_COOKIE_SECRET` must be a long random value, 32 bytes or more. Generate
one locally, for example with `openssl rand -hex 32`, and paste it into the
secret field. Never reuse the development fallback.

### 4.6 Deploy

1. Trigger the first build and deploy.
2. Watch the build log; the native `better-sqlite3` build is the usual slow
   step.
3. When the service reports healthy, open the public URL and continue to
   section 5 to point Twilio at it, then run the smoke tests in section 7.

If the first deploy fails the health check, the 30 second initial delay may not
have been enough for SQLite initialization. Check that the volume is mounted at
`/data` and that `DATABASE_PATH` points inside it.

---

## 5. Environment variables

Non-secret values for the service. Replace `REPLACE_ME` with the hostname
Northflank assigns, or with your custom domain. Use no trailing slash anywhere.

| Variable | Value | Notes |
| --- | --- | --- |
| `NODE_ENV` | `production` | Required by Next and by the Caddy proxy setup. |
| `PORT` | `8080` | Public HTTP port that Caddy binds. Northflank terminates TLS in front of it. |
| `APP_PORT` | `3000` | Internal Next.js port. Not public. |
| `RELAY_PORT` | `8081` | Internal relay port. Not public. |
| `DATABASE_PATH` | `/data/off-by-one.db` | Must be inside the mounted volume. |
| `METRICS_PATH` | `/data/metrics.jsonl` | Must be inside the mounted volume. |
| `NEXT_TELEMETRY_DISABLED` | `1` | Keeps build and runtime quiet. |
| `SIMULATION_MODE` | `1` | Starts credential-free. Set `0` only after the provider keys are in place. |
| `PUBLIC_BASE_URL` | `https://REPLACE_ME.code.run` | Exact public origin, no trailing slash. Used in TwiML. |
| `RELAY_WS_URL` | `wss://REPLACE_ME.code.run/ws` | Exact WebSocket URL, no trailing slash. Twilio appends `?session=...`. |
| `TWILIO_VALIDATE_SIGNATURE` | `1` | Rejects unsigned or invalid Twilio webhook POSTs with 403. |
| `TWILIO_ALLOWED_TO_PREFIXES` | `+1,+44,+61,+65,+62` | Allowed `To` prefixes: US/CA, GB, AU, SG, ID. |

Secrets are the twelve variables in section 4.5. The app reads them the same
way as on Fly; nothing else changes.

---

## 6. Twilio console setup

Once the service is healthy and you know its hostname:

1. In the Twilio console, open the phone number used for the demo.
2. Set **A call comes in** to Webhook, URL
   `https://REPLACE_ME.code.run/twiml/voice`, method `POST`.
3. Open the TwiML App used by the browser SDK and set its Voice URL to the same
   `https://REPLACE_ME.code.run/twiml/voice`, method `POST`.
4. Confirm `PUBLIC_BASE_URL` is exactly `https://REPLACE_ME.code.run` and
   `RELAY_WS_URL` is exactly `wss://REPLACE_ME.code.run/ws`.
5. Both URLs must be HTTPS or WSS, must match the deployed host, and must have
   no trailing slash. A trailing slash changes the signature the app validates
   and breaks webhook checks.
6. If the hostname changes, update the Twilio URLs and both environment
   variables together, then restart the service.

Keep `TWILIO_VALIDATE_SIGNATURE=1` in production. If signature validation is
disabled, anyone who finds the webhook URL can drive calls.

---

## 7. Smoke tests

Run these against the public hostname after each deploy.

```bash
# 1. Health: expect 200 with database "ok" and relay "configured"
curl -fsS https://REPLACE_ME.code.run/api/health

# 2. Landing page: expect 200 HTML
curl -fsS -o /dev/null -w "%{http_code}\n" https://REPLACE_ME.code.run/

# 3. Docs page: expect 200 HTML
curl -fsS -o /dev/null -w "%{http_code}\n" https://REPLACE_ME.code.run/docs

# 4. Judge console: expect 200 HTML
curl -fsS -o /dev/null -w "%{http_code}\n" https://REPLACE_ME.code.run/judge
```

WebSocket upgrade over the public port:

```bash
npx wscat -c "wss://REPLACE_ME.code.run/ws?role=judge"
```

Expect the socket to stay open and the relay to send a `hello` message. Send
nothing and press Ctrl+C. If the upgrade fails, check that the port is marked
HTTP and public and that `/ws*` still proxies to `127.0.0.1:8081` in the
Caddyfile.

SQLite persistence across a restart:

1. Open `/judge` and create or seed a session, or complete one simulated call.
2. Note the session in the dashboard.
3. Restart the service from the Northflank console, without deleting the
   volume.
4. Reload `/judge` and confirm the same session is still listed. If it is
   gone, the volume is not mounted at `/data` or `DATABASE_PATH` points at the
   container filesystem.

One replica only:

1. In the service settings, confirm instances is `1`.
2. Do not enable autoscaling. The volume is ReadWriteOnce, and two writers on
   one SQLite file is the failure mode the single-container design avoids.

Also confirm the relay end to end locally if you changed relay code:

```bash
RELAY_PORT=8091 DATABASE_PATH=./data/verify-relay.db npx tsx src/server/relay.ts
node scripts/smoke-relay.mjs
```

---

## 8. Twilio cost note

Twilio is billed separately from Northflank.

- Upgrading out of trial requires a minimum payment of about $20. That credit
  is consumed by usage, and trial restrictions disappear only after the
  upgrade.
- ConversationRelay is about $0.07 per minute. A five minute demo call is
  about $0.35; ten demo calls are about $3.50.
- A phone number is about $1.15 per month.

Budget the Twilio side separately: $20 minimum top-up, then roughly $1.15 per
month for the number plus $0.07 per demo minute. The Northflank baseline in
section 2 is about $12.12 per month of the free allowance.

---

## 9. Rollback

Railway Free is the primary no-card host and Fly.io is the paid fallback.
`fly.toml` and `docs/DEPLOYMENT.md` are kept in sync with the same image and the
same environment contract. To move to Railway instead, follow
`docs/DEPLOYMENT_RAILWAY.md` and retarget the same two Twilio URLs.

To roll back to Fly:

1. Deploy or confirm the Fly app from `docs/DEPLOYMENT.md`.
2. Point the Twilio number Voice URL and the TwiML App Voice URL back to
   `https://<fly-app>.fly.dev/twiml/voice`.
3. Set `PUBLIC_BASE_URL` and `RELAY_WS_URL` on Fly to the Fly hostname, and
   leave the Northflank copies untouched in case you switch back.
4. Copy the SQLite file from the Northflank volume if you need the sessions
   recorded there. The two platforms do not share storage.

Do not run both platforms against the same Twilio number at the same time. The
two deployments will both accept webhooks and split sessions unpredictably.

---

## 10. Caveats before judging

- The Northflank Sandbox is not a production SLA. It is fine for a demo and a
  hackathon submission, not for a public launch.
- Set a billing alert at or just above $20 so a runaway build or egress spike
  cannot silently exceed the free allowance.
- The volume is ReadWriteOnce. Exactly one instance, no autoscaling, and no
  blue-green swap that runs two writers at once.
- Back up the database before judging. From inside the container, or from a
  one-off job on the same volume:

  ```bash
  node scripts/backup-db.mjs --source /data/off-by-one.db --dest-dir /data/backups
  ```

  Download the newest file from `/data/backups` before the demo window.
- Restarting the service is quick but not instant. Do not restart it between
  a judge dialing in and the call connecting.
- The image runs as root because the volume is mounted root-owned. That is a
  known hardening item, not a regression.
- `SIMULATION_MODE=1` is the safe default for the first deploy. Flip it to `0`
  only after all provider secrets are set and verified, and flip it back to `1`
  if a provider key is exhausted during judging.
- If you change the hostname, update all four places: the Twilio number Voice
  URL, the TwiML App Voice URL, `PUBLIC_BASE_URL` and `RELAY_WS_URL`.

---

## 11. File reference

| File | Purpose |
| --- | --- |
| `deploy/northflank-service.json` | Service template: repo, Dockerfile build, plan, port, health check, non-secret environment. |
| `deploy/northflank-volume.json` | Volume template: 1 GiB, `/data`, ReadWriteOnce. |
| `.dockerignore` | Keeps design kits, archives, data and env files out of the build context. |
| `Dockerfile` | One container: Next, relay, Caddy, public port 8080. |
| `Caddyfile` | Routes `/ws*` to the relay and everything else to Next. |
| `docs/DEPLOYMENT_RAILWAY.md` | Railway Free runbook, the primary no-credit-card host. |
| `docs/DEPLOYMENT.md` | Fly.io runbook, the paid fallback, and the shared container contract. |

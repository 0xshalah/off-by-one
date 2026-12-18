# Operations Runbook - Off by One

**Status:** Operator runbook, v0.1
**Last updated:** 2026-12-12
**Owner:** On-call operator (placeholder: `<name>`)
**Scope:** daily checks, incident response, backup and restore, metrics, cost
control, and severity levels for the judging window.

The deployment target is one container with Caddy in front of Next.js and the
relay, plus a persistent volume at `/data` (decision D9). Commands below use
`<app-name>`, `<container>`, `<host>`, and `<app-domain>` placeholders. Use the
host CLI that matches the final deployment: Fly.io, Railway, or Docker.

Status labels are the same as `docs/TWILIO_SETUP.md`: implemented, planned,
requires console setup, blocked.

---

## 1. Service map

| Component | Port | Health signal | Failure impact |
| --- | --- | --- | --- |
| Caddy | `PUBLIC_PORT` (platform `PORT`, otherwise 8080) internal; platform edge 443 and 80 | `curl -I https://<app-domain>`, `curl -s http://127.0.0.1:8080/api/health` | Nothing is reachable |
| Next.js | 3000 internal | `GET /` 200, `GET /api/health` 200 | Judge UI, tokens, reset, seed fail |
| Relay | `RELAY_PORT` (default 8081 locally and in the target single-container layout) | TCP connect, `[relay] listening` log, WSS upgrade | Calls connect then go silent |
| SQLite | `/data/off-by-one.db` | `PRAGMA quick_check`, file exists | State, memory, transcripts fail |
| Metrics | `/data/metrics.jsonl` | Appends on each turn, file grows | Latency history lost, calls unaffected |
| Twilio number | external | Test call, Console Debugger | PSTN entry point dead |
| Twilio billing | external | Balance, usage trigger | Calls stop mid-judging |
| Providers | external | LLM/TTS/STT latency and errors | Degraded or failed calls |

The health endpoint `GET /api/health` is **implemented** in
`src/app/api/health/route.ts`. It checks SQLite with `SELECT 1` and reports
whether `RELAY_WS_URL` is configured. It does not open a WebSocket, so a green
health response does not prove the relay is alive. Pair it with D4 and D5.

### 1.1 Health endpoint contract (implemented)

```json
{
  "ok": true,
  "service": "off-by-one",
  "db": "ok",
  "relay": "configured",
  "uptimeSeconds": 3600
}
```

- `ok` is true only when the database answers.
- `db` is `ok` or `error`.
- `relay` is `configured` when `RELAY_WS_URL` is set, otherwise `unchecked`.
  It is not a liveness probe for the relay process.
- The route returns 503 when `db` is `error`.
- It returns no file paths, environment values, secret names, or session data.
- There is no `version` field today. If you add one, use a short git SHA, not a
  branch name or a build path.

A healthcheck that claims the relay is healthy when it only read an env var is
misleading. Use `/api/health` for the database and app, and D5 for the socket.

---

## 2. Daily checks during judging

Judging runs **2027-02-04 to 2027-02-16 PT**. Run these checks twice a day, at
about 08:30 and 20:00 PT, and once immediately after any incident. Record the
results in section 8.

| # | Check | Command or location | Healthy | Action threshold |
| --- | --- | --- | --- | --- |
| D1 | Public app reachable | `curl -fsS -o /dev/null -w "%{http_code} %{time_total}\n" https://<app-domain>/` | 200, under 1.0 s | Any non-200, or over 3 s twice |
| D2 | Health endpoint | `curl -fsS https://<app-domain>/api/health` | `ok: true`, `db: "ok"`, `relay: "configured"` | 503, `db: "error"`, or `relay: "unchecked"` |
| D3 | TLS certificate | `curl -vI https://<app-domain> 2>&1 \| grep -i expire` | More than 14 days to expiry | Less than 7 days |
| D4 | Relay listening | `fly logs -a <app-name>` or `docker logs <container>` | `[relay] listening on` present after boot | No relay line since restart |
| D5 | WebSocket upgrade | `npx wscat -c "wss://<app-domain>/ws?session=healthcheck"` | Connects, then close | Handshake fails |
| D6 | Twilio balance | Console > Billing > Balance | More than $8 | Less than $8, or auto-recharge fired |
| D7 | Usage trigger | Console > Billing > Usage triggers | $15 trigger active, no alert | Alert fired, trigger missing |
| D8 | Number live | Call `<+1XXXXXXXXXX>` from a US or CA phone | Pre-roll then Mira | No ring, error message, or fast busy |
| D9 | Twilio errors | Console > Monitor > Debugger, last 24 h | No new 11200, 13224, or relay errors | Any repeating error |
| D10 | Application errors | Container logs, last 200 lines | No unhandled 500s, no SQLITE errors | Any 500 on `/twiml/*` or `/api/*` |
| D11 | p50 and p95 | Judge Dashboard latency card | p95 under 1,500 ms with 20 or more samples | p95 over 1,500 ms for 3 checks |
| D12 | Database size | `du -h /data/off-by-one.db*` | Under 200 MB | Over 400 MB, or WAL over 50 MB |
| D13 | Disk free | `df -h /data` | More than 30 percent free | Less than 15 percent free |
| D14 | Outbound count | `sqlite3 /data/off-by-one.db "SELECT kind, count(*) FROM outbound_calls WHERE created_at > strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 day') GROUP BY kind;"` | Under 10 per day | 20 per day, or unexpected destinations |
| D15 | Last write time | `sqlite3 /data/off-by-one.db "SELECT max(created_at) FROM turns;"` | Within the last 12 h on an active day | Older than 24 h while calls are happening |
| D16 | Backup exists | `ls -lh /data/backups` or the off-host bucket | Today's backup present | Missing two days in a row |
| D17 | Secrets intact | Hosting secret list, names only | All six Twilio values plus keys present | Any missing or rotated by accident |
| D18 | Prompt health | Place one internal test call | In character, no assistant phrasing | Any `How can I help` or system prompt leak |

### 2.1 Notes on the checks

- D2 proves the app can open SQLite. It does not prove the relay is running;
  `relay: "configured"` only means the env var is set. Use D4 and D5 for the
  socket.
- D5 opens a WebSocket with a fake session key. This creates no session because
  the relay only creates state on a `setup` message. Close it immediately.
- D11 measures **total turn time**, not first audio. `metrics.jsonl` stores
  `ttftMs` and `totalTurnMs`; `ttsFirstByteMs` is recorded as `0` because TTS
  first-byte instrumentation does not exist yet. See section 5.
- D15 can be misleading on a quiet day. Compare with D8 and the Twilio Debugger.
- D14, D15, and the queries in section 5 assume the `sqlite3` CLI. The current
  runtime image does not include it. Run them from a host with the CLI, or use
  the read-only Node one-liner in section 4.4.
- D18 is a manual quality check. Do it before the first judge is likely awake and
  again before the evening window.

### 2.2 What to do when a check fails

| Check | First response |
| --- | --- |
| D1 or D2 | Open the host dashboard, check the last deploy, restart the container. If it does not recover in 10 minutes, roll back to the previous image (SEV1). |
| D4 or D5 | Restart the relay. If the process is up but `/ws` fails, check the Caddy route and certificate. |
| D6 or D7 | Top up immediately, even during judging. A $20 top-up takes minutes; a dead number lasts hours. |
| D8 | Open the number config, confirm the webhook and HTTP method. Test the webhook with curl. If the number itself is suspended, contact Twilio support and note the case ID. |
| D9 or D10 | Read the exact error, not just the count. Fix the route or restart. Keep the error text for the incident log. |
| D11 | Check provider status pages, then the relay logs. If ElevenLabs is slow, switch to Google and restart. |
| D12 or D13 | See the disk full runbook in section 3.4. Do not delete the database. |
| D14 | If unexpected outbound calls appear, treat it as toll fraud (SEV1) and follow section 3.5. |
| D16 | Take a manual backup before doing anything else. |
| D17 | Restore from the secret manager backup, redeploy, and rotate anything that was exposed. |

---

## 3. On-call runbooks

Each runbook follows the same shape: symptom, confirm, mitigate, verify, then
write it down. Do not skip the verification step; a restart that appears to work
can fail on the next call.

### 3.1 Provider outage

#### Gemini outage or quota exhaustion

**Symptom:** replies stall for 2 seconds, then a cached stall line plays, or the
relay falls back to OpenAI. If both fail, Mira repeats a stall line and the call
degrades.

**Confirm:**

1. Relay logs show a primary LLM error or a TTFT over 2,000 ms.
2. Gemini status page or quota dashboard shows an incident or a hard limit.
3. A test call still answers, which means the relay and Twilio are healthy.

**Mitigate:**

1. Let the automatic fallback to `gpt-4o-mini` run for 5 minutes. It is
   implemented in `src/server/llm.ts`.
2. If OpenAI is also failing, switch the primary model to a known-good provider
   by changing `GEMINI_MODEL` or the provider keys, then restart Next and the
   relay.
3. If no LLM is available, the honest fallback is to stop accepting new calls
   rather than let callers hear repeated stall lines. Disable the number webhook
   temporarily and post a status note.

**Verify:** place one call, confirm a coherent reply within 2 seconds of the
caller finishing, and confirm a `totalTurnMs` sample under 2,000 ms.

#### ElevenLabs outage or quota

**Symptom:** the call connects, then audio fails or the leg drops into
`/twiml/after`. The caller hears the Google voice on the next leg.

**Confirm:**

1. Twilio Debugger shows a Conversation Relay or TTS error.
2. ElevenLabs dashboard shows an incident or usage over 85 percent of quota.
3. `/twiml/after` returns `ttsProvider="Google"`.

**Mitigate:**

1. Set `TTS_PROVIDER=Google` in the hosting secrets and restart. This changes new
   calls immediately; existing calls only switch when the `<Connect>` action
   fires.
2. Keep `TWILIO_VOICE_ID` consistent with the provider. If Google is active, the
   voice value must be a Google voice string, not an ElevenLabs ID. The current
   `/twiml/after` route uses a hardcoded fallback voice, so the main route needs
   a matching value.
3. Do not claim ElevenLabs is active in the demo if the switch happened. Update
   the caption or re-record.

**Verify:** call the number, listen to the first sentence, and confirm it is the
Google fallback. Check that the call survives to the end of a chapter.

#### Deepgram outage

**Symptom:** Conversation Relay connects but caller speech is not transcribed.
Mira may greet, then never respond.

**Confirm:** Twilio Debugger shows a transcription error; the relay receives no
`prompt` events.

**Mitigate:** there is no app-level STT fallback today. `transcriptionProvider`
is hardcoded to `Deepgram`. Options:

1. Wait for Deepgram or Twilio to recover. Check both status pages.
2. Change `transcriptionProvider` only after verifying a supported alternative
   in the Conversation Relay schema. Do not guess an attribute value during an
   incident.
3. If the outage is prolonged, disable the number webhook and put a clear notice
   on the site. Do not leave callers in silence.

**Verify:** speak one sentence and confirm a `prompt` event reaches the relay.

#### Twilio platform outage

**Symptom:** inbound calls fail, browser tokens fail, or the Debugger shows
platform errors across services.

**Mitigate:** check status.twilio.com. There is no second telephony provider in
this project. Post a status note, keep the app up, and wait. Do not rotate
credentials during a platform outage; it adds noise without fixing anything.

### 3.2 WebSocket failure

**Symptom:** the call connects, the pre-roll plays, then silence. The relay log
may show `connected` but no `setup`, or nothing at all.

**Confirm:**

1. `npx wscat -c "wss://<app-domain>/ws?session=healthcheck"` from outside the
   host.
2. `curl -I https://<app-domain>` for certificate and proxy health.
3. Relay log for `[relay] listening on` and `[relay] setup session=`.
4. Caddy log for a 502 or a 101 upgrade failure on `/ws`.

**Common causes:**

- `RELAY_WS_URL` is `ws://` in production, so the browser blocks mixed content.
- Caddy routes `/ws` to the wrong port, or the relay binds a public interface
  instead of loopback.
- The relay process died but Next.js is still serving.
- The certificate covers the apex but not the host used in the URL.
- A corporate or hotel network blocks WSS. Test from a phone hotspot.

**Mitigate:**

1. Fix the URL or proxy route, restart the relay, and redeploy if the env changed.
2. If only one network is affected, it is the caller's network. Ask them to try a
   different connection.
3. If the relay is crash-looping, read the last 100 lines, fix the cause, and
   restart. Do not restart in a loop without reading the error.

**Known limitation:** when the `<Connect>` action fires after a drop,
`/twiml/after` reconnects and reloads the session from SQLite, but it emits the
chapter opening line, not a dedicated "Sorry, terrible line" resume line. State
and memory survive; the first sentence after reconnect is the opening line.
Do not claim the exact PRD recovery line until a resume-specific greeting ships.

### 3.3 Database lock or corruption

**Symptom:** 500 responses, `SQLITE_BUSY`, `database is locked`, or a relay that
stops writing turns.

**Confirm:**

```bash
# If the sqlite3 CLI is available:
sqlite3 /data/off-by-one.db "PRAGMA journal_mode;"
sqlite3 /data/off-by-one.db "PRAGMA quick_check;"
sqlite3 /data/off-by-one.db "SELECT count(*) FROM turns;"
ls -lh /data/off-by-one.db*
```

Expected: `wal`, `ok`, a plausible row count, and one `-wal` plus one `-shm`
file. A `-wal` file larger than 50 MB suggests a checkpoint problem.

**Mitigate:**

1. Confirm there is exactly one container and one process writing the database.
   Two instances on different volumes is the most common cause after a bad
   deploy.
2. Confirm no developer is running `npm run dev` or `npm run relay` against the
   production volume.
3. Restart the container once. A clean shutdown checkpoints WAL.
4. If the lock persists, stop the app, take a `.backup`, run `PRAGMA
   wal_checkpoint(TRUNCATE)`, then restart.
5. If `quick_check` is not `ok`, restore the latest backup (section 4). Do not
   run `VACUUM` on a corrupt live file.
6. Add `busy_timeout` if it is still missing. A five second timeout turns a hard
   lock error into a short wait:

```ts
db.pragma("busy_timeout = 5000");
```

This is a code TODO (W1/W7). Note it in the incident log.

**Verify:** place a test call, confirm a new turn row, and confirm no 500s for 10
minutes.

### 3.4 Disk full

**Symptom:** writes fail, SQLite returns `SQLITE_FULL`, metrics append silently
fails, the container may crash.

**Confirm:**

```bash
df -h /data
du -sh /data/* | sort -h
ls -lh /data/off-by-one.db*
du -sh /var/log 2>/dev/null
```

**Mitigate:**

1. Do not delete the database or the WAL file. Stop the app first if you must
   move files.
2. Remove old backups beyond the retention window (section 4), oldest first.
3. Rotate or truncate container logs. Keep at least the last 48 hours.
4. Checkpoint and, if safe, vacuum a copy. Use the shipped backup script for a
   consistent copy; `VACUUM` needs the SQLite CLI or a Node one-liner:

```bash
node scripts/backup-db.mjs --source /data/off-by-one.db \
  --dest-dir /data/backups --keep 7
# If sqlite3 is available:
# sqlite3 /data/backups/off-by-one-<stamp>.db "VACUUM;"
```

5. Expand the volume or move `/data` to a larger disk. On Fly, `fly volumes
   extend`; on Railway, resize the volume. Verify the mount after resizing.
6. Restart and confirm new writes.

**Verify:** `df -h /data` has more than 25 percent free, a test call writes a
turn, and `metrics.jsonl` grows by one line.

### 3.5 Runaway spend or toll fraud

**Symptom:** Twilio usage jumps, unfamiliar destinations appear, the $15 trigger
fires, or the LLM provider reports unusual volume.

**Confirm:**

1. Console > Monitor > Calls, last 24 hours. Sort by duration and destination.
2. Console > Billing > Usage. Compare with the expected call volume.
3. Provider dashboards for token usage and spend.
4. Relay logs for a burst of `setup` lines from unexpected session keys.

**Mitigate, in this order:**

1. Set `TTS_PROVIDER=Google` to stop ElevenLabs spend on new calls.
2. Set a new random `JUDGE_PIN` and `JUDGE_ACCESS_KEY`. Do not leave the
   access key empty unless the PIN fallback is intentional; empty does not mean
   open access.
3. Rotate `SESSION_COOKIE_SECRET` to invalidate every issued browser and judge
   cookie, then redeploy. Live calls keep their relay session; new session reads
   need a fresh cookie.
4. Rotate the Twilio auth token and API key. This breaks token minting and the
   callback REST call, so no new paid legs start. Existing calls may finish.
5. Restrict geo permissions to US and CA only.
6. If the abuse continues, disable the number webhook and keep the browser app
   offline until the leak is understood.
7. Check the LLM keys for parallel abuse and set hard spend caps at the provider.

**Verify:** no new calls for 15 minutes, the balance stops falling, and the token
route returns 501 or 500 until the new secrets are deployed.

**Do not** simply delete rows from `judge_events`; they are the evidence.

### 3.6 Leaked key or secret

**Symptom:** a key appears in a commit, a log, a screenshot, a support ticket, or
a public post.

**Mitigate:**

1. Revoke the credential at the provider immediately. Revocation is not optional
   and does not wait for a root-cause review.
2. Create a replacement, update the hosting secret, and redeploy.
3. Confirm the old credential fails.
4. Review usage for the exposure window.
5. Scan git history:

```bash
gitleaks detect --source . --log-opts="--all"
git log -p --all | grep -nE "AC[0-9a-f]{32}|SK[0-9a-f]{32}|AIza[0-9A-Za-z_-]{20,}"
```

6. If the key is in a public commit, rotate first. Rewriting history is optional
   after rotation; the key is already public.
7. Record the window, the spend, and the rotation time in the incident log.

### 3.7 Twilio number issue

**Symptom:** the number does not ring, calls go to a carrier error, or the webhook
returns an error.

**Confirm:**

1. Console > Phone Numbers > the number. Voice capability present, webhook set
   to `https://<app-domain>/twiml/voice` POST.
2. `curl -i -X POST https://<app-domain>/twiml/voice` returns 200 `text/xml`.
3. Twilio Debugger for the inbound call SID.
4. Balance and account status. A suspended account can still show the number.
5. Geo permissions include the caller's country.
6. Try a second carrier and a second country in the allowed list. If only one
   carrier fails, it is a carrier path issue, not the app.

**Mitigate:**

1. Fix the webhook or method.
2. Top up if the balance is low.
3. If the number is suspended or released, contact Twilio support with the call
   SIDs and the number SID. Ask for the fastest restoration path.
4. If restoration will take more than a day during judging, buy a replacement
   number, point it at the same webhook, and update the Devpost testing
   instructions and README. A working replacement is better than a dead original.
5. Do not change the number casually. Judges may have already saved it.

### 3.8 Deploy rollback

**Symptom:** a new deploy breaks calls, the UI, or the database schema.

**Mitigate:**

1. Roll back to the previous image or release on the host.
2. Confirm the volume is unchanged and the app opens the existing database.
3. Run one inbound call and one browser call.
4. If the new deploy ran a destructive migration, restore the pre-deploy backup
   before rolling forward again.
5. Freeze deploys during the judging window unless the fix is for a SEV1.

**Rule:** no schema-changing deploy after 2027-02-03 without a tested backup and
a rollback plan.

---

## 4. Backup and restore

### 4.1 What to back up

| File | Why | Frequency | Retention |
| --- | --- | --- | --- |
| `/data/off-by-one.db` | Sessions, memory, turns, events | Daily, plus before every deploy | 7 newest by default (`--keep` to change) |
| `/data/metrics.jsonl` | Latency history | Daily | 30 days |
| Hosting secrets | Recovery after a host loss | On change, in a password manager | Until project shutdown |

Do not back up `.env` files into the repository or a public bucket. Store secrets
in a password manager, not in the same place as the database.

### 4.2 Consistent SQLite backup

A live `cp` of a WAL database can capture a torn state. The repository now ships
`scripts/backup-db.mjs`, which uses `better-sqlite3`'s backup API, verifies the
copy with `PRAGMA integrity_check`, and prunes old files. Do not add the
`sqlite3` CLI just for this.

```bash
node scripts/backup-db.mjs
node scripts/backup-db.mjs --source /data/off-by-one.db \
  --dest-dir /data/backups --keep 7
```

The script writes `off-by-one-<timestamp>.db`, opens the new file read-only, and
checks integrity. A failed copy is renamed `.corrupt` so retention ignores it.
Exit code 0 means a verified backup. Use `--keep 14` if you want two weeks
instead of one; pick one number and keep `docs/MAINTENANCE.md` in sync.

Then copy the verified backup off the host:

```bash
# Fly.io example. Verify the command for the chosen host.
fly ssh sftp get "/data/backups/off-by-one-<stamp>.db" "./backups/"

# Docker example.
docker cp "<container>:/data/backups/off-by-one-<stamp>.db" "./backups/"
```

Set permissions on the copy:

```bash
chmod 600 ./backups/off-by-one-*.db
```

### 4.3 Metrics backup

`metrics.jsonl` is append-only and not required for a call to work. A plain copy
is acceptable:

```bash
cp /data/metrics.jsonl "/data/backups/metrics-${STAMP}.jsonl"
gzip -9 "/data/backups/metrics-${STAMP}.jsonl"
```

If the file is being written during the copy, the last line may be partial. The
reader should skip malformed lines; document that in the analysis script.

### 4.4 Restore procedure

1. Announce the maintenance window. Stop new calls by disabling the number
   webhook if judges are active.
2. Stop the app and the relay. Do not restore under a live writer.
3. Move the current files aside:

```bash
mv /data/off-by-one.db "/data/off-by-one.db.pre-restore.$(date -u +%s)"
mv /data/off-by-one.db-wal "/data/off-by-one.db-wal.pre-restore.$(date -u +%s)" 2>/dev/null || true
mv /data/off-by-one.db-shm "/data/off-by-one.db-shm.pre-restore.$(date -u +%s)" 2>/dev/null || true
```

4. Copy the chosen backup into place and set ownership and mode:

```bash
cp "/data/backups/off-by-one-<stamp>.db" /data/off-by-one.db
chown <app-user>:<app-group> /data/off-by-one.db
chmod 600 /data/off-by-one.db
```

5. Start the app and the relay.
6. Verify with a read-only query. If the `sqlite3` CLI is not in the image, use
   the maintenance helpers from a Node one-liner:

```bash
node -e "const D=require('better-sqlite3'); const d=new D('/data/off-by-one.db',{readonly:true}); console.log(d.pragma('integrity_check')); console.log(d.prepare('SELECT count(*) AS n FROM sessions').get(), d.prepare('SELECT count(*) AS n FROM turns').get());"
```

7. Open `/call`, place one test call, and open `/judge` to confirm a known session loads. A browser session loads with its own cookie. A PSTN session needs `POST /api/judge/unlock` with `JUDGE_ACCESS_KEY` first, or `/api/judge/session` returns 403.
8. Re-enable the number webhook.
9. Record the restore time, the backup stamp, and any lost turns in the incident
   log.

### 4.5 Backup and purge automation

**Status:** scripts implemented; the deployed schedule is not configured or
verified yet.

- `node scripts/backup-db.mjs` takes and verifies the backup.
- `npx tsx scripts/purge-old-data.ts` expires old turns and events; see section
  5.9 and `docs/MAINTENANCE.md`.
- `docs/MAINTENANCE.md` section 4 documents Fly scheduled machines for a daily
  backup at 03:30 UTC and a purge at 04:00 UTC. Create those machines during
  deployment and verify the first run.

The Jan 8 gate requires at least one verified restore, not just a backup file.
An untested backup is a hope, not a control.

---

## 5. Metrics and instrumentation

### 5.1 What exists today

- `metrics.jsonl`: one JSON line per completed Mira turn. It includes
  `sessionKey`, `chapter`, `ttftMs`, `ttsFirstByteMs` (currently a `0`
  placeholder, not a measurement), `totalTurnMs`, `provider`, and `recordedAt`.
- In-process rolling window of the last 200 samples, exposed through
  `/api/judge/session` and the Judge Dashboard.
- `judge_events`: `trust_updated`, `gate_passed`, `chapter_advanced`,
  `ending_delivered`, `call_cap_warning`, `call_capped`, `call_silence_hangup`,
  and `seed`.

### 5.2 What the percentiles actually measure

`p50` and `p95` on the dashboard are percentiles of `totalTurnMs`: the time from
receiving a caller prompt to sending the final text chunk to Twilio. They are
**not** first-audio-to-caller latency, because `ttsFirstByteMs` is not measured.
The PRD target of 1,500 ms p95 applies to first audio. Do not compare the
dashboard number directly to that target without saying which metric it is.

To measure first audio, the relay needs a TTS first-byte timestamp from Twilio or
a timestamped media event. That instrumentation is planned (W2/W5). Until then,
label demo captions as "turn latency" and keep the PRD table as an engineering
target, not a measured claim.

### 5.3 Percentile command

```bash
tail -n 200 /data/metrics.jsonl \
  | jq -s 'map(.totalTurnMs) | sort | . as $a
      | {count: ($a|length),
         p50: $a[((($a|length) * 0.50)|floor)],
         p95: $a[((($a|length) * 0.95)|floor)],
         max: $a[-1]}'
```

For the full file, drop `tail`. Skip malformed lines with `jq -R 'fromjson?
| select(.totalTurnMs != null)'` if a partial write is suspected.

### 5.4 Calls per day

There is no `call_started` event today. The closest durable signals are:

```sql
-- New sessions per day. This counts first contact, not calls.
SELECT date(created_at) AS day, count(*) AS new_sessions
FROM sessions
GROUP BY day
ORDER BY day DESC;
```

```sql
-- Calls that reached a terminal event.
SELECT date(created_at) AS day, type, count(*) AS n
FROM judge_events
WHERE type IN ('ending_delivered', 'call_capped', 'call_silence_hangup')
GROUP BY day, type
ORDER BY day DESC, type;
```

For a true call count, count `[relay] setup session=` lines in the host logs, or
add a `call_started` event. Adding that event is a small, high-value TODO before
judging.

Outbound callbacks are now durable, so count them directly:

```sql
SELECT date(created_at) AS day, kind, count(*) AS n
FROM outbound_calls
GROUP BY day, kind
ORDER BY day DESC, kind;
```

This counts reservations, not completed calls. A reservation is released when
Twilio rejects the request, so the count is close to the number of call attempts.

### 5.5 Pass rate per gate

```sql
-- Gate passes, excluding seeded sessions when you want organic behavior.
SELECT substr(detail, 1, instr(detail, ':') - 1) AS gate,
       count(*) AS passes
FROM judge_events
WHERE type = 'gate_passed'
  AND session_key NOT IN (
    SELECT session_key FROM judge_events WHERE type = 'seed'
  )
GROUP BY gate
ORDER BY gate;
```

A pass rate needs a denominator: sessions that reached the chapter. Approximate
with a cumulative count:

```sql
WITH chapters(chapter) AS (VALUES (1), (2), (3), (4), (5))
SELECT c.chapter,
       (SELECT count(*) FROM sessions s WHERE s.chapter >= c.chapter)
         AS sessions_at_or_beyond
FROM chapters c
ORDER BY c.chapter;
```

`gate_passed` is emitted on transition and again on seed. Deduplicate by
`session_key, gate` when computing a funnel. Do not present a raw event count as
a conversion rate.

### 5.6 Ending distribution

```sql
SELECT ending_branch, count(*) AS n
FROM sessions
WHERE ending_branch IS NOT NULL
GROUP BY ending_branch
ORDER BY n DESC;
```

Expect three values: `high_trust`, `middle`, `low_trust`. A spike in one branch
usually means the trust rubric or the seed fixtures are off, not that callers are
predictable.

### 5.7 Extraction failures

**Status:** not instrumented. `extractTurn` returns an empty result on failure
and the relay swallows the error by design, so a failed extraction looks like a
turn with no new nodes. There is no `extraction_failed` event.

Until that event exists, use these proxies:

- A turn in `turns` with no corresponding new `memory_nodes` row after it.
- A caller name captured in conversation but still null in `sessions`.
- A gate that should have passed but did not.

Add an `extraction_failed` event with the chapter, the provider error class, and
no transcript text. That is a TODO for W2/W5.

### 5.8 Error rate

There is no structured error log. Use:

- Twilio Debugger error count per day.
- Container stderr for unhandled exceptions.
- 5xx counts in the Caddy access log, if access logging is enabled.

Do not invent an error-rate percentage from a dashboard that does not exist.

### 5.9 Retention purge

Implemented in `src/lib/maintenance.ts` and `scripts/purge-old-data.ts`.

- Default window: 30 days.
- Purges `turns` and `judge_events` older than the cutoff, in one transaction.
- Keeps `memory_nodes` by default so the five-call arc still remembers a caller.
  Add `--include-memory-nodes` only if you accept losing the graph.
- Never deletes `sessions`, `outbound_calls`, `metrics.jsonl`, or backups.
- Does not shrink the file; deleted pages are reused. `VACUUM` a copy, not the
  live database.

Preview, then run:

```bash
npx tsx scripts/purge-old-data.ts --dry-run
npx tsx scripts/purge-old-data.ts --db /data/off-by-one.db --days 30
```

Scheduling: `docs/MAINTENANCE.md` section 4 gives Fly scheduled-machine commands
for a 04:00 UTC purge and a 03:30 UTC backup. The scripts are implemented; the
deployed schedule is not configured or verified yet. Until it is, run the purge
manually after the daily backup and record the JSON summary.

Important: the landing page and UI display `30-DAY TEXT POLICY`. That claim is
only true once the scheduled purge has run at least once on the deployed volume.
Track this as a privacy claim, not a cosmetic copy item.

---

## 6. Incident severity and roles

### 6.1 Severity levels

| Level | Definition | Examples | Response target | Update cadence |
| --- | --- | --- | --- | --- |
| SEV1 | The submission cannot be judged, or money/data is actively at risk | Site down, number dead, relay down for all calls, confirmed key leak, runaway spend, database lost | Acknowledge in 15 minutes, mitigate in 60 minutes | Every 30 minutes |
| SEV2 | A core path is degraded but a workaround exists | Browser callback fails, TTS failover broken, p95 over 2,500 ms, disk over 90 percent, database lock | Acknowledge in 1 hour, mitigate in 4 hours | Every 2 hours |
| SEV3 | A feature or quality issue that does not block judging | One chapter gate unreliable, extraction misses nodes, dashboard stale, transcript endpoint errors | Next business day | Daily |
| SEV4 | Cosmetic or documentation issue | Typo, caption mismatch, stale screenshot | Before submission | Weekly |

During the judging window, default to one level higher when unsure. A dead
number is never a SEV2.

### 6.2 Roles

This is a solo submission. The same person may hold several roles. Write down
which role is active during an incident so decisions are clear.

| Role | Responsibility | Placeholder |
| --- | --- | --- |
| Incident lead | Declares severity, makes the call to disable a path, owns the timeline | `<name>` |
| Telephony operator | Twilio Console, number, balance, geo, call SIDs | `<name>` |
| Application operator | Deploys, restarts, reads logs, rolls back | `<name>` |
| Communications | Updates README, Devpost, Discord, and any judge-facing note | `<name>` |
| Scribe | Writes the timeline, evidence, and follow-ups | `<name>` |

### 6.3 Incident log template

```text
Incident:
Severity:
Start time (UTC):
Detected by:
Impact:
Current status:
Timeline:
  - hh:mm action, result
Evidence:
  - call SID, error text, screenshot path
Mitigation:
Root cause:
Follow-up owner and date:
```

Store the log outside the public repository if it contains phone numbers, keys,
or judge identities.

---

## 7. Cost model and controls

All amounts are budget placeholders except the Twilio figures from the PRD.

| Item | Budget | Timing | Control | Status |
| --- | --- | --- | --- | --- |
| Twilio promo credit | $25 | Request 2026-12-12, before the 2026-12-23 to 2027-01-04 freeze | Expires 2027-01-25 17:00 PT; do not rely on it for judging | requires action |
| Twilio real top-up | $20 plus card on file | By 2027-01-24 | Keep balance above $8 through 2027-02-16 | requires action |
| Twilio usage trigger | $15 alert | Before the first live call | Email and manual Google TTS throttle | requires console setup |
| Hosting | About $5 per month | From first deploy | One instance, one volume, no autoscaling | config exists; deployment pending |
| ElevenLabs | `<plan cost>` per month or quota | Demo and judging | Switch to Google at 85 percent of quota | requires account setup |
| Google Neural2 TTS | Usage based, `<monthly cap>` | Fallback and development | Hard cap on the Google project | requires console setup |
| Gemini 3.5 Flash-Lite | Usage based, pennies per hundred calls per PRD | All calls | Hard spend cap; fallback to OpenAI | requires console setup |
| OpenAI GPT-4o-mini | Usage based, `<monthly cap>` | LLM fallback and extraction | Hard spend cap | requires console setup |
| Domain and TLS | `<annual cost>` | Before deploy | Platform edge terminates TLS; domain still a placeholder | requires deployment |
| Total cash before judging | About $25 to $30 plus provider usage | By 2027-01-24 | Keep a $20 buffer | target |

### 7.1 The $15 trigger

The trigger is an alert, not a hard stop. When it fires:

1. Confirm the spend is expected (demo recording, 20-call test, judging traffic).
2. If unexpected, follow the runaway spend runbook in section 3.5.
3. Switch `TTS_PROVIDER` to `Google` if ElevenLabs is the largest line item.
4. Do not top up blindly. Find the destination or provider driving the spend.

### 7.2 Cost per call, rough shape

The exact numbers depend on call length and provider pricing. Track three
quantities per call instead of guessing a single price:

- PSTN minutes, from Twilio.
- LLM input and output tokens, from the provider dashboard.
- TTS characters, from ElevenLabs or Google.

A six minute call is the worst case by design. The 6 minute cap is also the
budget cap.

---

## 8. Daily check log

Copy this table for each day of the judging window.

| Date | D1 | D2 | D6 balance | D8 number | D9 errors | D11 p95 | D12 DB | D16 backup | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2027-02-04 | | | | | | | | | |
| 2027-02-05 | | | | | | | | | |
| 2027-02-06 | | | | | | | | | |
| 2027-02-07 | | | | | | | | | |
| 2027-02-08 | | | | | | | | | |
| 2027-02-09 | | | | | | | | | |
| 2027-02-10 | | | | | | | | | |
| 2027-02-11 | | | | | | | | | |
| 2027-02-12 | | | | | | | | | |
| 2027-02-13 | | | | | | | | | |
| 2027-02-14 | | | | | | | | | |
| 2027-02-15 | | | | | | | | | |
| 2027-02-16 | | | | | | | | | |

Use `ok`, `warn`, or `fail`, plus a one-line note. A row of empty cells is not a
check.

---

## 9. Pre-judging readiness checklist

Run this on 2027-02-03, the day before judging opens.

- [ ] Number is live, webhook set, and tested from two carriers.
- [ ] Browser call and browser callback tested from an external network.
- [ ] `JUDGE_PIN` set, documented in the Devpost testing instructions, and not in
      the public repo.
- [ ] `JUDGE_ACCESS_KEY` set for PSTN inspection, or the `JUDGE_PIN` fallback is
      intentional and documented.
- [ ] `SESSION_COOKIE_SECRET` is a long random value, not the development
      fallback. Old cookies fail after rotation.
- [ ] Access checks hold: missing session cookie returns 401, a PSTN key without
      judge unlock returns 403, and a burst returns 429 with `Retry-After`.
- [ ] Balance above $15 with a card on file through 2027-02-17.
- [ ] $15 usage trigger active and the alert email is monitored.
- [ ] Geo permissions limited to US, CA, GB, AU, SG, ID.
- [ ] Backups exist for today and yesterday, and one restore has been tested.
- [ ] The daily backup and purge schedule is created, and at least one run is
      verified in the logs. If not, run the purge manually and record it.
- [ ] Health endpoint returns 200 with `db: "ok"` and `relay: "configured"`.
- [ ] p95 measured across at least 20 calls and labeled with the correct metric.
- [ ] All three endings reachable and seeded fixtures verified.
- [ ] Prompt injection spot check passes.
- [ ] Two-session isolation verified.
- [ ] Logs do not print secrets or full session keys.
- [ ] Deploys frozen except for SEV1 fixes.
- [ ] Incident contact and status note template ready.
- [ ] Post-judging shutdown date (2027-02-17 or later) on the calendar.

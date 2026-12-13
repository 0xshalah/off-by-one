# Maintenance - Retention, Backup and Restore

**Status:** Operator procedure, v0.1
**Last updated:** 2026-12-12
**Scope:** transcript retention, SQLite backups, restore, and the scheduled jobs
that keep both running. The on-call incident runbook is `docs/OPERATIONS.md`;
this file is the routine maintenance counterpart.

Read `docs/OPERATIONS.md` section 4 before a restore. If the two documents
disagree about an emergency step, the runbook wins.

---

## 0. Privacy promise, restated

**No audio is ever stored.** The relay receives Twilio Conversation Relay text
events and writes transcript text plus telemetry fields. There is no audio file,
no recording URL, and no media bucket in this project. The pre-roll says "no
audio is stored" and the ending dossier exports `.txt` while the Judge dashboard
exports a labeled JSON artifact with no audio (PRD sections 3, 10 and 13).

What exists on the persistent volume:

| Path | Contents | Privacy class |
| --- | --- | --- |
| `/data/off-by-one.db` | sessions, memory nodes, text turns, judge events, outbound call rows | text only |
| `/data/off-by-one.db-wal`, `-shm` | SQLite write-ahead log and shared memory index | text only |
| `/data/metrics.jsonl` | latency samples, session key, chapter, no transcript text | text only |
| `/data/backups/*.db` | point-in-time copies of the database | text only |

If a future change adds audio, it must update the pre-roll, this document, the
PRD and the Devpost description in the same change. Do not store audio quietly.

---

## 1. Retention policy

The 30 day text TTL comes from PRD section 5 (`turns`) and section 10 (text
transcripts are eligible for 30-day deletion; the purge script is manual and its
schedule is not verified).

| Table | Default retention | Why |
| --- | --- | --- |
| `turns` | 30 days | Transcript text. This is the row type the PRD names. |
| `judge_events` | 30 days | Operational detail that can quote a caller phrase. Expired with the turns it describes. |
| `memory_nodes` | kept (no TTL) | The cross-call memory graph. Calls 2 through 5 reference these nodes. |
| `sessions` | kept | Chapter, trust and flags for an active five-call arc. Contains `caller_name` and nothing else personal. |
| `outbound_calls` | not purged by this tool | Rate-limit ledger. Used for the 24 hour daily cap and fraud review. |

### 1.1 Why memory nodes are kept by default

PRD section 5 only names `turns` for the 30 day purge. It does not put the graph
on a timer. The product premise is that Mira remembers a caller across five
calls; deleting an old `person` or `promise` node mid-week would break the
relationship the whole submission is built on.

The trade-off is explicit:

- Pro: the five-call arc works without a chapter reset, and returning judges see
  continuity.
- Con: a `memory_nodes.summary` or `verbatim` value can contain caller text, and
  it survives past 30 days even though the turn that produced it does not.
- Default: keep nodes. This matches the PRD's narrower TTL wording.

### 1.2 Opting into node expiry

If a stricter posture is needed (for example, a privacy request or a public
deployment with unrelated callers), expire nodes with the same cutoff:

```bash
# Preview first. Nothing is deleted.
npx tsx scripts/purge-old-data.ts --dry-run --include-memory-nodes

# Then delete. This removes nodes older than 30 days.
npx tsx scripts/purge-old-data.ts --include-memory-nodes
```

Do this only when you accept that old sessions lose their graph. A session whose
nodes are gone still opens, but Mira will not recall the earlier calls. For a
judging window, leave the default on.

`purgeExpiredData` in `src/lib/maintenance.ts` implements this. The
`keepMemoryNodes` option defaults to `true` for exactly this reason.

### 1.3 Purge semantics

- Rows are expired when `created_at < cutoff`, where
  `cutoff = now - days` in ISO 8601 UTC. A row exactly on the boundary survives.
- `days` defaults to 30. `--days 7` shortens the window; nothing assumes 30.
- All deletes run in one transaction. A reader never sees a half-purged session.
- Sessions are never deleted by the purge. Only their transcript rows are.
- The purge does not touch `outbound_calls`, `metrics.jsonl`, or backups.
- The window applies to `judge_events` too. During an active fraud
  investigation, export the events you need before the next purge; the retention
  job does not know about an open case.

### 1.4 Cost and locking

`turns` has no index on `created_at` (the schema indexes `session_key, id`), so a
purge scans the table. At this project's volume (a few thousand rows) that is
milliseconds. Run it off-peak anyway: the delete takes a short write lock, and
WAL keeps readers going but a long purge is still the wrong thing to start
mid-call.

The purge does not shrink the file. Deleted pages go on SQLite's freelist and
are reused. `checkpoint` truncates the `-wal` file, not the main database. To
reclaim disk, `VACUUM` a **copy**, never the live file (see `docs/OPERATIONS.md`
section 3.4).

---

## 2. Backup policy

### 2.1 When to take a backup

| Moment | Why | Command |
| --- | --- | --- |
| Daily before the judging window opens (about 08:00 PT) | A clean point before the day's calls | `node scripts/backup-db.mjs` |
| Before every deploy | Rollback target if a migration or code change is wrong | `node scripts/backup-db.mjs` |
| Before a demo or a recorded run | Protect seed fixtures and a known-good graph | `node scripts/backup-db.mjs` |
| Before a restore | Preserve the current file even if it is suspect | `node scripts/backup-db.mjs` |
| Before `VACUUM` on a copy | Never vacuum the only copy | `node scripts/backup-db.mjs` |

The daily job is the floor, not the ceiling. The cheap moment to take an extra
backup is before touching anything.

### 2.2 Retention

Default: keep at most **7** backup files in the destination directory.
`--keep <n>` changes that. Use `--keep 14` if you want two weeks instead of one.
`docs/OPERATIONS.md` section 4.1 also names 7 as the default. Pick one number
and use it consistently.

Only files named `off-by-one-<timestamp>.db` in the destination directory are
pruned. Other files are left alone. Backup files are full database copies and
contain the same text as the live database. Treat them as private: never commit
them, never put them in a public bucket.

### 2.3 The backup script

`scripts/backup-db.mjs` uses the `better-sqlite3` backup API, which takes a
consistent snapshot of a live WAL database without stopping the app. If the API
is missing or throws, it falls back to `VACUUM INTO`.

```bash
node scripts/backup-db.mjs
node scripts/backup-db.mjs --source /data/off-by-one.db --dest-dir /data/backups
node scripts/backup-db.mjs --keep 14
```

Defaults: source `./data/off-by-one.db`, destination `./data/backups`,
destination name `off-by-one-<ISO timestamp>.db` with colons and dots replaced
by hyphens so Windows and object storage both accept it.

What it guarantees:

- Never overwrites an existing file. A name collision gets a numeric suffix.
- Runs `PRAGMA integrity_check` on the new file and prints `integrity: ok`.
- On a failed check, renames the file to `<name>.db.corrupt` and exits 1. A
  corrupt file is never left under a valid backup name and is never pruned into
  the restore rotation.
- Removes the empty `-wal` and `-shm` files that a read-only integrity check can
  create next to a WAL-mode snapshot.
- Prunes only after a verified backup, so a failed run never deletes history.
- Refuses `:memory:` and a missing source. Exit 0 only means a verified file
  exists.

Output example:

```text
source: /data/off-by-one.db
destination: /data/backups/off-by-one-2026-12-12T16-00-00-000Z.db
method: backup API
size: 53248 bytes (52.0 KB)
integrity: ok
pruned: none (keeping 7 in total)
```

### 2.4 Copy backups off the host

A backup on the same volume as the database does not survive a lost volume.
Copy it out after the daily run:

```bash
# Fly.io
fly ssh sftp get "/data/backups/off-by-one-<stamp>.db" "./backups/"

# Docker
docker cp "<container>:/data/backups/off-by-one-<stamp>.db" "./backups/"
```

An untested backup is a hope, not a control. Restore one before 2027-02-03 (see
the checklist in section 6).

---

## 3. Restore procedure

Stop writers first. Restoring under a live process is how a WAL file gets mixed
with a different main file.

### 3.1 Fly.io / Linux host

On Fly, `fly ssh console` needs a running machine, and the volume is attached to
the app machine. To get a shell with the volume mounted and no app writer:

1. Disable the number webhook in the Twilio console so no new call arrives.
2. Stop the app machine.
3. Start a temporary machine from the same image that mounts the volume but runs
   `sleep`, then open a shell on it.
4. Do the file swap in that shell.
5. Destroy the temporary machine, start the app machine, re-enable the webhook.

```bash
# 1. Find the app machine and its image.
fly machine list -a <app-name>
fly image show -a <app-name>

# 2. Stop the app so nothing writes the database.
fly machine stop <app-machine-id> -a <app-name>

# 3. Temporary shell on the same volume. --restart no keeps it from looping.
fly machine run <current-image-ref> -a <app-name> --region sin \
  --volume obo_data:/data --restart no --name obo-restore \
  --command "sleep 3600"
fly ssh console -a <app-name> -s        # select obo-restore

# 4. Inside the temporary machine, preserve the current files.
mkdir -p /data/restore-hold
mv /data/off-by-one.db     /data/restore-hold/off-by-one.db.$(date -u +%s)
mv /data/off-by-one.db-wal /data/restore-hold/off-by-one.db-wal.$(date -u +%s) 2>/dev/null || true
mv /data/off-by-one.db-shm /data/restore-hold/off-by-one.db-shm.$(date -u +%s) 2>/dev/null || true

# 5. Put the chosen backup in place.
cp /data/backups/off-by-one-<stamp>.db /data/off-by-one.db
chmod 600 /data/off-by-one.db
# The current image runs as root, so no chown is needed. Add one if the image
# later runs as a non-root user.

# 6. Confirm the WAL and SHM files are gone. They must not be copied over.
ls -l /data/off-by-one.db*

# 7. Leave the shell, then remove the temporary machine and start the app.
fly machine destroy <obo-restore-id> -a <app-name>
fly machine start <app-machine-id> -a <app-name>
```

If you keep a long-running shell open on the app machine instead, stopping the
app is still mandatory. Do not swap files under a live writer, even for a few
seconds.

### 3.2 Local Windows

```powershell
# Stop Next, the relay and any tsx process that belongs to this project.
Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
  Where-Object { $_.CommandLine -like "*off-by-one*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId }

Move-Item .\data\off-by-one.db     ".\data\off-by-one.db.pre-restore"
Remove-Item .\data\off-by-one.db-wal, .\data\off-by-one.db-shm -ErrorAction SilentlyContinue

Copy-Item ".\data\backups\off-by-one-<stamp>.db" ".\data\off-by-one.db"
```

Deleting `-wal` and `-shm` is required. A stale WAL from the old file replayed
against the restored file is a corrupted database, not a recovered one.

### 3.3 Verify the restore

```bash
# If the sqlite3 CLI is installed:
sqlite3 /data/off-by-one.db "PRAGMA integrity_check;"
sqlite3 /data/off-by-one.db "SELECT count(*) FROM sessions; SELECT count(*) FROM turns;"

# If it is not, use the project module through tsx:
npx tsx -e "import {openDatabase} from './src/lib/db'; import {integrityCheck,databaseStats} from './src/lib/maintenance'; const db=openDatabase(process.env.DATABASE_PATH||'./data/off-by-one.db'); console.log(integrityCheck(db)); console.log(databaseStats(db)); db.close();"
```

Expected: `integrity: ok`, plausible row counts, and no new `-wal` until the app
writes. Then open `/call`, place one test call, and load the same browser session
in `/judge` to confirm. A PSTN session needs `/api/judge/unlock` first, or the
session read returns 403. Re-enable the number webhook. Record the restore time,
the backup stamp, and any lost turns in the incident log.

`integrityCheck` returns `{ ok, result }`. `databaseStats` returns
`sessions`, `turns`, `nodes`, `events`, `outboundCalls` and logical `bytes`
(`null` for an in-memory database). Both take an open `Database` instance and
are safe to call from a health route.

---

## 4. Scheduled jobs

### 4.1 Fly.io: run maintenance inside the app machine

A Fly volume is attached to one machine at a time. A separate scheduled machine
cannot mount `obo_data` while the app machine holds it, so the supported pattern
for this single-volume design is to run the job inside the app machine over
`fly ssh console`. That is also the only way to reuse the credentials and the
working directory that are already in the container.

Run this from an external cron host, a CI schedule, or by hand:

```bash
# Backup, daily at 03:30 host time.
fly ssh console -a <app-name> -C "cd /app && node scripts/backup-db.mjs --source /data/off-by-one.db --dest-dir /data/backups --keep 7"

# Purge, daily at 04:00 host time. Runs after the backup.
fly ssh console -a <app-name> -C "cd /app && npx tsx scripts/purge-old-data.ts --db /data/off-by-one.db --days 30"
```

For an unattended job, create a Fly token with a dedicated machine user and set
`FLY_API_TOKEN` in the scheduler's secret store. Do not put the token in a crontab
line that is visible in process listings.

GitHub Actions example (`.github/workflows/maintenance.yml`):

```yaml
name: maintenance
on:
  schedule:
    - cron: "30 3 * * *"
  workflow_dispatch:
jobs:
  backup:
    runs-on: ubuntu-latest
    steps:
      - uses: superfly/flyctl-actions/setup-flyctl@master
      - run: |
          flyctl ssh console -a "$FLY_APP" -C "cd /app && node scripts/backup-db.mjs --source /data/off-by-one.db --dest-dir /data/backups --keep 7"
        env:
          FLY_API_TOKEN: ${{ secrets.FLY_API_TOKEN }}
          FLY_APP: <app-name>
```

Add a second job or workflow for the purge at 04:00, and keep the backup first.
GitHub's scheduler can be delayed by several minutes under load; that is fine for
these jobs.

If you later add a dedicated maintenance machine, it has to be the only machine
mounting the volume. Use `fly machine run` with `--volume obo_data:/data`,
`--schedule daily`, and `--restart no`. Without `--restart no`, the default
restart policy is `always` and a finite job restarts in a loop. Scheduled
machines use a fuzzy interval anchored to the machine's creation time, not a
precise cron expression; create the backup machine before the purge machine if
order matters, and verify the actual run time in `fly machine list`.

A second long-lived app instance on the same volume is never acceptable. One
writer owns `/data`.

### 4.2 Local Windows Task Scheduler

Use the full path to `node.exe` or make sure PATH is available to the task. Run
the task as the same user that owns `data\`.

```bat
schtasks /Create /TN "OffByOneBackup" /SC DAILY /ST 03:30 ^
  /TR "cmd /c cd /d C:\Users\Administrator\Documents\Off by One && node scripts\backup-db.mjs --source data\off-by-one.db --dest-dir data\backups --keep 7 >> data\backups\backup.log 2>&1"
```

And a purge task at 04:00:

```bat
schtasks /Create /TN "OffByOnePurge" /SC DAILY /ST 04:00 ^
  /TR "cmd /c cd /d C:\Users\Administrator\Documents\Off by One && npx tsx scripts\purge-old-data.ts --db data\off-by-one.db --days 30 >> data\backups\purge.log 2>&1"
```

Notes:

- The `^` continuation is for `cmd.exe`. In PowerShell, put the whole `/TR`
  argument on one line.
- `npx` in a scheduled task is slower and depends on PATH. If it fails, call the
  local binary: `node_modules\.bin\tsx.cmd`.
- Verify with `schtasks /Run /TN "OffByOneBackup"` and read the log. A task that
  exists but has never run is not a control.
- Windows has no cron. If the machine sleeps, the task does not run; enable
  "Run task as soon as possible after a scheduled start is missed" in Task
  Scheduler properties.

### 4.3 Purge dry run

Before enabling any schedule, preview what it will delete:

```bash
npx tsx scripts/purge-old-data.ts --db /data/off-by-one.db --dry-run
```

The dry run is read-only and prints the cutoff, the row counts it would delete,
and current table sizes. If the counts look wrong, do not run the delete.

---

## 5. Failure behavior

| Situation | Script behavior | Operator action |
| --- | --- | --- |
| Source database missing | backup exits 1, no file written | Check `--source` and the volume mount |
| Integrity check fails | backup renamed `<name>.db.corrupt`, exits 1 | Do not restore it. Investigate the live database, then take a fresh backup |
| Backup API busy | logs the error and tries `VACUUM INTO` | None if the fallback succeeds; check the method line |
| Destination name exists | picks a numeric suffix, never overwrites | None |
| Purge on `:memory:` | exits 1 | Use a real path |
| Purge finds nothing | exits 0 with zero counts | Normal on a quiet day |
| Prune cannot delete | backup still succeeds, error surfaces | Check permissions or disk |

A failed backup does not prune anything. That ordering is deliberate.

---

## 6. Judging window checklist

One page. Run the daily column each morning of 2027-02-04 through 2027-02-16.
Run the pre-window column on 2027-02-03.

### 6.1 Before the window (2027-02-03)

- [ ] `npx vitest run src/lib/maintenance.test.ts` passes (purge, stats,
      integrity).
- [ ] A backup exists from today and yesterday, and both pass
      `PRAGMA integrity_check`.
- [ ] One restore has been performed into a scratch path and verified, not just
      a backup file created.
- [ ] Backup files are copied off the host at least once.
- [ ] Purge dry run reviewed: counts are plausible and no active session is
      about to lose its graph.
- [ ] Disk free above 30 percent on `/data`; database under 200 MB.
- [ ] `wal_checkpoint(TRUNCATE)` has run and `-wal` is small.
- [ ] `outbound_calls` count is below the 20 per day cap.
- [ ] No audio files exist anywhere on the volume (`find /data -type f` shows
      only `.db`, `.jsonl`, logs, backups).

### 6.2 Daily during judging

- [ ] Backup ran and printed `integrity: ok`.
- [ ] Backup count is 7 or fewer, newest is today.
- [ ] Purge ran after the backup, or is scheduled for tonight.
- [ ] `databaseStats` row counts are growing, not frozen (frozen means no
      writes, which means calls are failing).
- [ ] `integrityCheck` returns `ok`.
- [ ] `-wal` file is under 50 MB.
- [ ] Disk free above 30 percent.
- [ ] No `.corrupt` backup files appeared in the backup directory.
- [ ] If anything failed, note it in `docs/OPERATIONS.md` section 8 and take a
      manual backup before changing anything.

### 6.3 Before a deploy, demo or recorded run

- [ ] Manual backup, verified `integrity: ok`.
- [ ] Copy the backup off the host.
- [ ] Record the backup filename in the change note.
- [ ] Know the restore command for the host (section 3) before starting.

### 6.4 After judging (2027-02-17 or later)

- [ ] Take a final verified backup and store it off the host.
- [ ] Keep the off-host copy until the Devpost review period ends.
- [ ] Then delete local `data/` on the host and remove the volume, unless the
      project continues.
- [ ] Do not publish the transcript database. It contains caller text.

---

## 7. Quick reference

```bash
# Retention
npx tsx scripts/purge-old-data.ts --dry-run
npx tsx scripts/purge-old-data.ts
npx tsx scripts/purge-old-data.ts --days 30 --include-memory-nodes

# Backup
node scripts/backup-db.mjs
node scripts/backup-db.mjs --source /data/off-by-one.db --dest-dir /data/backups --keep 7

# Inspect from Node
npx tsx -e "import {openDatabase} from './src/lib/db'; import {databaseStats,integrityCheck} from './src/lib/maintenance'; const db=openDatabase('./data/off-by-one.db'); console.log(databaseStats(db), integrityCheck(db)); db.close();"
```

Related documents: `docs/OPERATIONS.md` (incidents, restore in an emergency),
`docs/PRIVACY.md` (public privacy statement), `docs/DEPLOYMENT.md` (host setup).

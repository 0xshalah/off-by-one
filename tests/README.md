# Tests

Vitest is the single test runner. `npm test` runs `vitest run`, which picks up
both the unit tests under `src/**` and the integration tests under
`tests/integration/**` via `vitest.config.ts`.

## Layout

- `src/**/*.test.ts` - unit tests (state machine, telemetry, prompts).
- `tests/integration/api.test.ts` - route handlers called directly with a
  `Request`, no Next.js server and no network.
- `tests/integration/relay.test.ts` - spawns the real relay child process and
  speaks the Twilio Conversation Relay protocol over `ws` on localhost.

## Commands

```sh
# Everything (unit + integration, what CI runs)
npm test

# Unit tests only
npx vitest run src

# Integration tests only
npx vitest run tests/integration

# One file
npx vitest run tests/integration/api.test.ts
npx vitest run src/lib/state-machine.test.ts

# One test by name
npx vitest run tests/integration/api.test.ts -t "malformed JSON"

# Watch mode
npx vitest
```

`node scripts/test-integration.mjs` is a thin wrapper that runs the integration
folder and prints a one-line pass/fail summary. It does not change `npm test`.

## Temporary database strategy

Each integration test file gets its own SQLite file:

- The file name is built from `os.tmpdir()` plus `crypto.randomUUID()`, so
  parallel workers and repeated runs never collide.
- The API suite sets `DATABASE_PATH` and `METRICS_PATH` before the route
  handlers are imported, because `src/lib/db.ts` resolves the path lazily on
  the first `getDb()` call.
- Session keys are also unique per run. Tests never share a session, node or
  turn, even though they share one file inside a suite.
- `afterAll` moves the `better-sqlite3` singleton onto `:memory:` (which closes
  the temp file handle), then deletes the database plus any `-wal`/`-shm`
  sidecars and the temp metrics JSONL. Windows will not delete an open SQLite
  file, hence the close-before-delete order and the short retry loop.
- The relay test passes its own temp database to the child process, kills the
  child in `afterAll`, asserts the process exited, then removes the same set of
  files. No orphan process or temp file is left behind.

`vitest.config.ts` sets `pool: "forks"`. Each test file runs in its own child
process, which isolates the module-level database singleton in `src/lib/db.ts`
and the in-memory telemetry window from other files. This is required for
correct SQLite behavior, not just speed.

## Why tests never call real providers

- `SIMULATION_MODE=1` puts the app in deterministic mock mode.
- `GEMINI_API_KEY` and `OPENAI_API_KEY` are forced to empty strings. The LLM
  adapter therefore uses its in-character mock stream, and the extraction
  sidecar uses its regex/heuristic fallback. Route tests still exercise the
  real handler logic, prompt building, trust math and persistence.
- Twilio is never contacted. The TwiML tests call the route functions directly
  and assert on the returned XML; the relay test connects a local `ws` client to
  a locally spawned bridge.
- `DATABASE_PATH` and `METRICS_PATH` point at temporary files, so a test run
  cannot mutate `./data/off-by-one.db`.

## Runtime

Expected on a normal laptop:

- Unit suite: a few seconds.
- Integration suite: roughly 3 to 8 seconds, dominated by the relay startup
  and the deliberate 2 second wait before the SQLite persistence check.
- Whole `npm test`: well under 30 seconds.

Per-test timeout and hook timeout are both 20 seconds.

## Relay test on Windows

The relay test starts the bridge with `node --import tsx src/server/relay.ts`.
If the local Node build cannot load the `tsx` import hook, the test is skipped
with a message naming the loader failure instead of failing the suite. The API
integration suite is unaffected. In that case, start the bridge manually with
`npm run relay` and run `node scripts/smoke-relay.mjs` against it.

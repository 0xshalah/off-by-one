# Off by One - Build Roadmap to Submission

**Status:** living document, v0.1
**Today:** 2026-12-12
**Submission deadline:** 2027-01-25 17:00 PT (2027-01-26 08:00 GMT+7)
**Judging window:** 2027-02-04 to 2027-02-16 PT
**Canonical product source:** `docs/PRD.md` v2.3
**Architecture contracts:** `docs/ARCHITECTURE.md`
**Known defects and statuses:** `docs/PROJECT_AUDIT.md`
**Decisions:** `docs/DECISIONS.md`

---

## 1. Where the project stands

### 1.1 Completed in the v0.1 scaffold

| Area | Evidence |
| --- | --- |
| Repo foundation | Next.js 15 App Router, React 19, TypeScript strict, Tailwind 3, MIT license, `.env.example`, README, PRD v2.3, audit, decisions |
| Routes | `/`, `/call`, `/ending`, `/judge`, `/docs`, `/about` and `/?judge=1` redirects, `/twiml/voice`, `/twiml/after`, `/api/twilio/token`, `/api/session/reset`, `/api/session/live`, `/api/session/summary`, `/api/session/dossier`, `/api/twilio/pstn`, `/api/judge/*`, `/api/simulate/turn` |
| Domain core | SQLite WAL schema, sessions/memory_nodes/turns/judge_events, 5 chapters, 5 gates, trust clamp, 3 endings, judge presets |
| Realtime | Conversation Relay WebSocket bridge, streaming LLM adapter, async memory extraction sidecar, 6-minute cap, 8-second silence policy, barge-in abort |
| Character | Mira character bible, 5 chapter prompts, fallback pools, 3 ending scripts, 1,800-token prompt assembly |
| UI | Switchboard landing, immersive call stage with simulation fallback, Live Judge Dashboard, ending dossier, system docs, PSTN modal, brand logo, PWA assets |
| Quality | 185 unit and integration tests, typecheck, production build, 6-document handoff |
| Assets | Brand kit, landing kit, hero handoff, CC0 ringback generated locally |

### 1.2 In verification now

The verifier is exercising the production server, every API route, the TwiML XML, the WebSocket relay with a real `ws` client, and the quality gates (no em dashes, no `rounded-full`, asset references, manifest validity).

### 1.3 Still open before a credible submission

| ID | Gap | Why it blocks |
| --- | --- | --- |
| G1 | Real Twilio call has never been placed end to end | The core rubric item is a live voice call, not a mock |
| G2 | Real Gemini/ElevenLabs calls have never been measured | Latency table and failover are claims until measured |
| G3 | Outbound browser callback is not proven | Call 2+ depends on the NPC initiating |
| G4 | PSTN inbound and PIN-gated PSTN outbound are not provisioned | Rules require a live number; anti-fraud requires gating |
| G5 | Reconnect recovery is not exercised against a real drop | Rubric explicitly rewards graceful recovery |
| G6 | Rate limits are in-memory only | Restart resets the caps; toll-fraud guard is weak |
| G7 | Transcript export is capped at 40 turns | The judge action should export the full session |
| G8 | Deployment has no Docker, Fly/Railway config, CI, healthcheck, or WS proxy | A local-only app cannot be judged |
| G9 | No integration or browser E2E tests | Regressions in the call path are invisible |
| G10 | Fonts depend on Google Fonts at build time | Offline demo and CI are fragile |
| G11 | Design tokens still have 599 raw hex uses | Rebranding and contrast fixes are error-prone |
| G12 | Demo video, Devpost copy, judge instructions, and submission checklist do not exist | The last mile is unscored work |

---

## 2. Target architecture

```text
                    Browser (WebRTC)                 PSTN caller
                          |                               |
                          v                               v
              +-----------------------+       +-----------------------+
              | Twilio Voice JS SDK   |       | Twilio inbound number |
              +-----------+-----------+       +-----------+-----------+
                          |                               |
                          +-----------+-------------------+
                                      v
                          Twilio Conversation Relay
                           /twiml/voice  /twiml/after
                                      |
                                      | WebSocket /ws
                                      v
              +-------------------------------------------+
              |  Single container                         |
              |                                           |
              |  Caddy :8080  ---- /ws ----> relay :8081 |
              |      |                                    |
              |      +---- everything else ----> Next :3000
              |                                           |
              |  SQLite /data/off-by-one.db (WAL)         |
              |  metrics.jsonl /data/metrics.jsonl        |
              +-------------------------------------------+
                                      ^
                                      |
                          Judge dashboard / API / transcript
```

**Deployment decision (D9).** One container, one public port, Caddy reverse proxy,
Next.js on 3000, relay on 8081, SQLite on a persistent volume at `/data`. This
keeps HTTP and WebSocket on the same origin, avoids two machines fighting over
one SQLite file, and gives Fly/Railway a single healthcheck target.

---

## 3. Workstreams

### W1 - Runtime integrity (critical path)

| Task | Files | Acceptance |
| --- | --- | --- |
| W1-1 Verify all routes and APIs | `src/app/**` | Verifier PASS matrix, no 500s in simulation |
| W1-2 Fix contract mismatches | `src/lib/*`, `src/server/*` | typecheck, tests, build, runtime smoke all pass |
| W1-3 Prove relay protocol | `src/server/relay.ts` | setup/prompt/interrupt/error/end handled; judge broadcast works |
| W1-4 Add health endpoint | `src/app/api/health/route.ts` | 200 JSON with db and relay status |
| W1-5 Git baseline | repo root | first commit, no secrets, zips ignored |

### W2 - Real provider adapters

| Task | Files | Acceptance |
| --- | --- | --- |
| W2-1 Gemini streaming with real SSE parsing | `src/server/llm.ts` | Call 1 reply streams token by token; TTFT logged |
| W2-2 OpenAI fallback on error or 2,000 ms TTFT | `src/server/llm.ts` | forced Gemini failure produces an OpenAI reply |
| W2-3 ElevenLabs voice selection and Google Neural2 fallback | `.env.example`, `docs/TWILIO_SETUP.md` | one documented voice id, one fallback voice |
| W2-4 Structured extraction with schema validation | `src/server/extraction.ts` | 10 golden utterances produce expected node kinds and trust deltas |
| W2-5 Provider timeout and cost guards | `src/server/llm.ts`, `src/lib/config.ts` | hard timeout, max tokens, no retry storm |

### W3 - Conversation quality and memory

| Task | Files | Acceptance |
| --- | --- | --- |
| W3-1 Play all 5 chapters against the mock and real LLM | `docs/CHARACTER_BIBLE.md`, prompts | each gate passes with natural dialogue |
| W3-2 Ending delivery and epilogue voicemail | `src/server/prompts.ts`, relay | all 3 endings reachable; post-Call-5 redial plays epilogue |
| W3-3 Trust delta calibration | extraction prompt | 20 labeled turns match the rubric within +/-5 |
| W3-4 Contradiction and promise extraction | extraction | at least 3 realistic examples stored verbatim |
| W3-5 Prompt injection and break-character tests | `src/server/prompts.test.ts` | banned phrases never appear; 3-push AI disclosure works |
| W3-6 1,800-token budget proof | prompt builder | over-budget fixture trims to <= 7,200 chars, keeps gate |

### W4 - Twilio telephony and anti-fraud

| Task | Files | Acceptance |
| --- | --- | --- |
| W4-1 Provision PSTN number and TwiML app | Twilio console, `docs/TWILIO_SETUP.md` | inbound call reaches `/twiml/voice` |
| W4-2 Browser outgoing leg via Voice JS SDK | `src/components/CallExperience.tsx` | real browser call connects |
| W4-3 Browser incoming callback | token route, relay, judge callback | Call 2 rings the browser after 5 seconds |
| W4-4 PIN-gated PSTN outbound | callback route, `JUDGE_PIN` | wrong PIN rejected; correct PIN places a call |
| W4-5 Persistent rate limits | new SQLite table or file | 1/session/min and 20/day survive restarts |
| W4-6 Reconnect recovery | relay + `/twiml/after` | forced drop resumes in character from SQLite |
| W4-7 6-minute cap and 8-second silence | relay | warning at 5:15, end at 6:00, second silence hang-up |

### W5 - Judge dashboard and telemetry

| Task | Files | Acceptance |
| --- | --- | --- |
| W5-1 Full transcript endpoint | `src/app/api/session/transcript/route.ts` | `text/plain` with every turn, judge downloads it |
| W5-2 Live polling for nodes, gates, events | `src/components/JudgePanel.tsx` | updates within 2 seconds of a turn |
| W5-3 Chapter jump and Call 5 presets | `src/app/api/judge/seed/route.ts` | one click to any chapter, high/low trust |
| W5-4 Trigger callback and simulate drop | judge panel, callback route | both buttons work or are explicitly disabled |
| W5-5 Rolling p50/p95 from real samples | `src/lib/telemetry.ts` | panel reads measured values, labels sample fallback |
| W5-6 Session isolation proof | tests | two browser UUIDs never share nodes or turns |

### W6 - Testing

| Layer | Tool | Coverage |
| --- | --- | --- |
| Unit | Vitest | state machine, telemetry, prompt builder, extraction heuristics |
| Integration | Vitest + route handlers | reset, seed, simulate, judge payload, TwiML XML |
| Relay | `ws` client script | setup, prompt, interrupt, error, judge broadcast |
| E2E | Playwright | `/`, `/call`, `/judge`, `/about` and `/?judge=1` redirects, simulation, mobile nav |
| Load | script | 2 concurrent sessions, 20 turns each, no cross-talk |
| Accessibility | axe or manual checklist | contrast, focus order, landmarks, keyboard rail |

### W7 - Deployment and operations

| Task | Files | Acceptance |
| --- | --- | --- |
| W7-1 Dockerfile with native build deps | `Dockerfile` | image builds and runs |
| W7-2 Single-container supervisor | `scripts/start-all.mjs` | Next + relay + Caddy start together |
| W7-3 Caddy reverse proxy for `/ws` | `Caddyfile` | WSS and HTTP share one origin |
| W7-4 Fly.io config and volume | `fly.toml` | `/data` mount, healthcheck, secrets |
| W7-5 CI | `.github/workflows/ci.yml` | install, typecheck, test, build on push |
| W7-6 Healthcheck and smoke script | `src/app/api/health/route.ts`, `scripts/healthcheck.mjs` | CI and uptime check can call it |
| W7-7 Deployment runbook | `docs/DEPLOYMENT.md` | a fresh operator can deploy in 15 minutes |

### W8 - Security and privacy

| Task | Files | Acceptance |
| --- | --- | --- |
| W8-1 PIN comparison with timing-safe equality | callback route | no timing leak |
| W8-2 Input validation on every JSON route | `zod` schemas | malformed body returns 400, never 500 |
| W8-3 Secret scan and `.env` hygiene | CI, `.gitignore` | no key-like strings in git history |
| W8-4 Transcript TTL purge job | `src/lib/db.ts`, script | 30-day delete, documented |
| W8-5 No audio storage proof | docs and code review | only text columns; export is text |
| W8-6 Rate-limit and abuse docs | `docs/SECURITY.md` | caps, geo permissions, $15 trigger documented |

### W9 - Accessibility and design system

| Task | Files | Acceptance |
| --- | --- | --- |
| W9-1 Replace remaining low-contrast terracotta text | `src/components/*` | all normal text >= 4.5:1 |
| W9-2 Token consolidation | `src/app/globals.css`, `tailwind.config.ts` | no raw hex in new code; documented ramp |
| W9-3 Bundle fonts locally | `src/app/fonts/*`, layout | build works offline |
| W9-4 Logo badge and card variants | `OffByOneLogo.tsx` | all shipped brand assets have a component |
| W9-5 Manifest and PWA completeness | `public/site.webmanifest` | `start_url`, `scope`, maskable icon |
| W9-6 Mobile and keyboard audit | components | 320 px, 768 px, keyboard-only pass |

### W10 - Demo and submission

| Task | Files | Acceptance |
| --- | --- | --- |
| W10-1 Demo script 2:50 | `docs/DEMO_SCRIPT.md` | every beat mapped to the PRD storyboard |
| W10-2 Devpost copy | `docs/DEVPOST_CHECKLIST.md` | title, tagline, tracks, video, number, PIN, repo |
| W10-3 Architecture diagram | `docs/diagrams/*` | matches the shipped system, not the aspiration |
| W10-4 Judge instructions | README | 3 steps: open `/`, start the call at `/call`, open `/judge` for the dashboard |
| W10-5 Final README pass | README | real URLs, real number, real PIN placeholder policy |
| W10-6 Submit early | Devpost | submitted by Jan 19, buffer to Jan 25 |

---

## 4. Phase schedule

| Phase | Dates | Goal | Exit criterion |
| --- | --- | --- | --- |
| Phase 0 | Dec 12 | Scaffold and baseline | typecheck, tests, build, runtime smoke pass; first commit |
| Phase 1 | Dec 13-17 | Runtime and providers | one real browser call to Call 1; Gemini and ElevenLabs measured |
| Phase 2 | Dec 18-24 | Full arc | 5 chapters, 3 endings, memory quality, epilogue |
| Phase 3 | Dec 26-Jan 4 | Telephony and judge mode | browser callback, PSTN inbound, PIN outbound, persistent caps |
| Phase 4 | Jan 5-11 | Hardening | 20 clean calls, p95 < 1.5 s, reconnect, isolation, a11y |
| Phase 5 | Jan 12-18 | Deployment and demo | public URL live, video recorded, README final |
| Phase 6 | Jan 19-25 | Submit and buffer | Devpost submitted; app and number stay live |

**Hard gate Jan 8:** 10 consecutive clean calls, measured p95 under 1.5 seconds, no unrecovered crash. If it fails, freeze features and harden the core. **Submission bar:** 20 consecutive clean calls in `docs/PRD.md` section 13.

---

## 5. Critical path

1. Verifier PASS matrix (W1).
2. Real provider adapters and one measured browser call (W2, W4-2).
3. Reliable outbound callback (W4-3) because Call 2+ depends on it.
4. Deployment with shared SQLite and WS proxy (W7) before any external judge touches the app.
5. Concurrency and reconnect proof (W5-6, W4-6) before the Jan 8 gate.
6. Demo recording (W10) is last and consumes three full days; do not start it before the Jan 8 gate.

Everything else is parallelizable.

---

## 6. Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Twilio promo credit expires or balance runs out | Medium | Live demo dies | Request $25 on Dec 12; top up $20 by Jan 24; $15 usage trigger; Google Neural2 fallback |
| ElevenLabs quota or voice unavailable | Medium | Voice quality drops | Audition 3 voices; auto-fallback to Neural2 at 85% quota |
| Gemini latency exceeds 2 s | Medium | Dead air | Streaming, 2 s TTFT cap, cached in-character stall line, GPT-4o-mini fallback |
| WebSocket drop mid-demo | Medium | Broken immersion | `/twiml/after` reload from SQLite; simulate-drop test in judge mode |
| SQLite locked by two processes | Low after D9 | 500s | One container, WAL, single writer, same volume |
| Fly/Railway volume lost | Low | Memory resets | Daily backup of the SQLite file; judge seeds are reproducible |
| Cross-session memory leak | Low | Privacy and rubric failure | Isolation test with two UUIDs; key every query by session |
| Scope creep into marketing polish | High | Miss the deadline | Freeze landing polish after Phase 1; only fix blocking a11y |
| No live PSTN number at judging | Medium | Rules violation | Provision early; keep number live through Feb 16 |
| Secrets committed | Low | Disqualification | CI secret scan, `.env.example` only, rotate if leaked |

---

## 7. Definition of done (from PRD section 13)

- [ ] 20 consecutive test calls with no unrecovered crashes.
- [ ] Measured p95 first-audio latency under 1,500 ms across 20 calls.
- [ ] All 3 Call 5 endings verified reachable and clearly distinct.
- [ ] Two concurrent browser sessions maintain isolated memory graphs and callbacks.
- [ ] Barge-in yields within ~400 ms on 3 consecutive Call 4 tests.
- [ ] Mid-call disconnect recovers without wiping SQLite session state.
- [ ] PSTN outbound callback rejects requests without `JUDGE_PIN`; rate limits enforced.
- [ ] No audio files stored on disk; transcript export works.
- [ ] Fresh `git clone` runs a first local call in under 60 seconds following README.
- [ ] No leaked secrets in `git log`; MIT license visible on GitHub About.

---

## 8. Wave plan

| Wave | Workers | Scope | Status |
| --- | --- | --- | --- |
| Wave 1 | 6 | PRD/docs, frontend port, core DB/state, relay/Twilio, character prompts, app/UI | done |
| Wave 1.5 | 1 | Verifier: runtime, API, relay, quality gates | done, PASS |
| Wave 2 | 4 | Deployment/CI, Twilio/ops docs, prompt QA tests, accessibility/token audit | done, PASS |
| Wave 3 | 5 | Persistent rate limits, transcript endpoint, provider tests, integration/relay tests, local fonts, logo variants | done, PASS |
| Wave 4 | 2 | A11y/token fixes, TTL purge and verified backups | done, PASS |
| Wave 5 | 2-3 | Live provider smoke, real Twilio/PSTN call, demo video, Devpost submit | next |

---

## 9. Immediate next 10 actions

1. Finish the verifier PASS matrix and fix every failure.
2. Add `GET /api/health` and confirm a single-container healthcheck.
3. Ship the Dockerfile, Caddyfile, Fly config, CI, and deployment runbook.
4. Replace in-memory callback limits with a SQLite-backed counter.
5. Add `GET /api/session/transcript` and point the judge export at it.
6. Add integration tests for reset, seed, simulate, judge payload, and TwiML XML.
7. Add a relay WebSocket test to CI.
8. Add a prompt golden test for banned phrases, gates, and the 1,800-token trim.
9. Fix the remaining contrast failure and bundle fonts.
10. Make the first git commit, then open the Devpost registration and request the $25 Twilio credit today.

---

## 10. What is explicitly out of scope before submission

- Multi-language switching (`<Language>` stretch goal).
- Speech-to-speech models.
- Raw audio DSP or custom EQ.
- User accounts, login walls, or OAuth.
- A second hackathon project.
- A full design-token code generator; manual tokens are acceptable until the palette freezes.
- Marketing animation polish beyond the shipped hero and landing sections.

# Off by One - Project Audit and Remediation Plan

**Audit date:** 2026-12-12
**Last updated:** 2026-12-13
**Scope:** repository root, all three design kit folders, both PRD sources, current `src/` tree
**Purpose:** consolidate every known defect into one prioritized engineering document with exact paths and evidence

**Status legend**

| Status | Meaning |
| --- | --- |
| `fixed in v0.1 scaffold` | Resolved by a recorded decision or contract in `docs/ARCHITECTURE.md` / `docs/DECISIONS.md`. Re-verify in the working tree before submission. |
| `open` | Still broken or unimplemented. |
| `decision needed` | Requires a product or engineering call before code changes. |

---

## 1. Repo inventory

### 1.1 Top level

| Path | Type | Size / count | Notes |
| --- | --- | --- | --- |
| `docs/ARCHITECTURE.md` | file | 11,625 B | v0.1 module contracts and decisions D1-D13. |
| `docs/PRD.md` | file | canonical PRD v2.3 | Completed from the truncated source; see section 5. |
| `perbaikan prd - full prd.md` | file | 295 lines | Source PRD dump. Contains formatting defects and a trailing chat artifact. Not shipped. |
| root `PRD*.md` (old file, filename contains a typographic dash) | file | 127 lines | Old truncated PRD. Stops mid-TwiML inside section 6.1. Not shipped. |
| `LICENSE` | file | MIT | Present at repo root; still needs the GitHub About panel check. |
| `.env.example` | file | 63 lines | Documents every provider variable, `SIMULATION_MODE`, `JUDGE_PIN`, TwiML signature validation, and the `To` allowlist. |
| `package.json` | file | v0.1.0 | Next 15.5, React 19, better-sqlite3, Twilio 6.4, Tailwind 3.4. |
| `src/` | tree | about 37 files at final pass | App Router pages, ported components, lib, content JSON, relay, and API routes. See 1.4. |
| `off-by-one-brand-kit/` | folder | 53 files | Brand vectors, PNGs, PWA icons, tokens, guidelines. |
| `off-by-one-full-landing-kit/` | folder | 30 files | Section mockups, assets, React components, content JSON. |
| `off-by-one-hero-handoff/` | folder | 12 files | Hero-only handoff, spec, alternate JSON, duplicate component. |
| `off-by-one-brand-kit-hq.zip` | archive | 5,717,082 B | 53 entries; matches folder exactly. |
| `off-by-one-full-landing-kit-hq.zip` | archive | 17,152,174 B | 30 entries; matches folder exactly. |
| `off-by-one-hero-handoff-kit.zip` | archive | 5,785,054 B | 12 entries; matches folder exactly. |

### 1.2 Zip versus folder equality

Verified by comparing `unzip -Z1 <zip>` against `find <folder> -type f` for each kit. The file lists are identical, with no extra or missing entries in either direction:

| Kit | Folder files | Zip entries | Diff result |
| --- | --- | --- | --- |
| Brand | 53 | 53 | empty |
| Full landing | 30 | 30 | empty |
| Hero handoff | 12 | 12 | empty |

Conclusion: the zips are faithful archives of the folders. There is no need to keep both zips in the submission repo if size matters (28.6 MB of archives); the folders are the working copies.

### 1.3 Brand kit structure

| Folder | Files | Contents |
| --- | --- | --- |
| `01-svg-vectors/icons/` | 7 | Icon in white, terracotta, paper, obsidian, mono, badge-light, badge-dark. |
| `01-svg-vectors/lockups/` | 10 | Horizontal, stacked, mono, light, dark, navbar, card plate. |
| `02-png-transparent-hq/icons/` | 7 | 2048 px transparent PNG renditions. |
| `02-png-transparent-hq/lockups/` | 10 | 2048-3200 px transparent PNG renditions. |
| `03-favicons-pwa/` | 9 | favicon set, Apple touch icon, Android chrome, `site.webmanifest`. |
| `04-social-and-brand-sheet/` | 5 | OG image, identity sheet, contact sheet, hero preview, geometry diagram. |
| `05-code-and-tokens/` | 5 | `design-tokens.css`, `tokens.json`, `tailwind.theme.snippet.ts`, `OffByOneLogo.tsx`, `BRAND_GUIDELINES.md`. |

### 1.4 src tree at final pass

The v0.1 scaffold landed during this audit. The current tree contains:

| Area | Files | State |
| --- | --- | --- |
| `src/app/` | `page.tsx`, `about/page.tsx`, `call/page.tsx`, `judge/page.tsx`, `lab/*`, `layout.tsx`, `globals.css`, `api/*` routes | Routes render; `/` is the Switchboard landing, `/judge` is the dashboard, `/about` and `/?judge=1` redirect; judge, reset, token, and TwiML endpoints exist. |
| `src/components/` | 10 files including `ExperienceHome`, `CallExperience`, `JudgePanel`, the five landing sections, `OffByOneHero`, `OffByOneLogo` | Kit ports with several audit defects already fixed; see statuses below. |
| `src/lib/` | `config.ts`, `db.ts`, `schema.sql`, `state-machine.ts`, `telemetry.ts`, `types.ts`, two tests | Schema includes `flags_json`; state machine matches PRD gates. |
| `src/server/` | `relay.ts`, `extraction.ts`, `llm.ts`, `prompts.ts` | Relay, streaming LLM, and extraction sidecar are present. |
| `src/content/` | `offbyone-landing.en.json` | Canonical content file; chapters now use `low` for Calls 1-3. |

Statuses in this document were checked against both the kit source and the scaffold. Where the scaffold port fixes a kit defect, the row is marked `fixed in v0.1 scaffold`.

---

## 2. Brand kit audit

### 2.1 What is strong

- Complete, production-grade vector set with true outlined geometry, not font-dependent type.
- Consistent icon and lockup naming across SVG and PNG renditions.
- Full favicon and PWA icon matrix at correct sizes.
- Sharp geometry rules are explicit: zero capsules, radii `0/2/3/4px`.
- Terracotta `#C85A32` plus accessible variant `#B24822` shows intent for WCAG compliance.
- `OffByOneLogo.tsx` supports `icon`, `compact`, `horizontal`, `stacked` variants and `dark`, `light`, `mono`, `white` themes.

### 2.2 Findings

| ID | Finding | Evidence | Impact | Status |
| --- | --- | --- | --- | --- |
| B1 | Logo motion CSS was disconnected from the rendered page | The kit file `off-by-one-brand-kit/05-code-and-tokens/design-tokens.css:43-59` defines `@keyframes obo-landline-pulse` and `.obo-mark-ringing`, but no kit component imports it. The scaffold now defines the same rules in `src/app/globals.css:67-145` and `src/components/OffByOneLogo.tsx:89` applies `obo-mark-ringing`. | The pulse works in the app, but the standalone kit remains an orphan unless manually wired. | `fixed in v0.1 scaffold` |
| B2 | Token drift across CSS, Tailwind, and JSON | App tokens now agree between `src/app/globals.css:6-24` and `tailwind.config.ts:10-26`. The brand sources still disagree: `off-by-one-brand-kit/05-code-and-tokens/design-tokens.css:9` sets `--obo-slate-light: #9BA5AF`, `tokens.json` uses `obsidianSurface #191E23` and `maxButtonRadiusPx: 4`, while the app uses `#A6B0B9` and `3px`. | Three sources of truth remain for anyone starting from the kit. The app is internally consistent; the archive is not. | `open` |
| B3 | Terracotta body text fails WCAG AA | `#C85A32` on `#111417` is approximately 4.37:1 contrast. Normal text needs 4.5:1. The scaffold fixed most small labels to `#E8845E`, but `src/components/CallExperience.tsx:540` still colors the small `MIRA` role label with `text-[#C85A32]`. | One remaining accessibility failure on the brand accent. | `open` |
| B4 | PWA manifest is incomplete | `off-by-one-brand-kit/03-favicons-pwa/site.webmanifest` has `display`, icons, colors, but no `start_url` and no `scope`. | Install prompts and audit tooling flag it; judges may open the manifest. | `open` |
| B5 | No fonts are bundled | `off-by-one-hero-handoff/snippets/layout.fonts.tsx:2` imports from `next/font/google`; no `.woff`/`.woff2` files exist in any kit. | Builds and offline demos require network access to Google Fonts; the "bundled asset kit" claim is not true for type. | `open` |
| B6 | Logo component lacks badge and card variants | `OffByOneLogo.tsx:3` allows `icon`, `compact`, `horizontal`, `stacked` only, while the kit ships `offbyone-icon-badge-light/dark` and `offbyone-card-dark-plate` assets. | Designers must inline or duplicate markup for badge and card use cases, which invites drift. | `open` |

---

## 3. Full landing kit audit

### 3.1 What is strong

- All five sections exist as separate, readable components plus a `LandingPageShell.tsx` assembly.
- Content is externalized into `04-content-and-tokens/offbyone-landing.en.json`, not hardcoded in JSX.
- True vector diagrams for dual-channel, barge-in waveform, memory graph, and trust trajectory.
- Section mockups are high resolution and internally consistent.
- The sharp editorial system is visually distinctive and matches the brand kit.

### 3.2 Findings

| ID | Finding | Evidence | Impact | Status |
| --- | --- | --- | --- | --- |
| L1 | `Call by Phone` was a dead control | Kit: `OffByOneHero.tsx:100-107` renders a button with `onCallByPhone`, but `LandingPageShell.tsx:30` passes only `onAnswerCall`. Scaffold: `src/components/LandingPageShell.tsx` passes `onCallByPhone={handleCallByPhone}` and the hero wires it to `/call?mode=pstn`. | A judge clicking the navigation CTA now reaches the call route. | `fixed in v0.1 scaffold` |
| L2 | `Download Session Log` was a dead control | Kit: `JudgeViewSection.tsx:14` declares `onDownloadLog`, but the shell omits it. Scaffold: `LandingPageShell.tsx` builds a real text export and passes `handleDownloadLog`. | Export now downloads `off-by-one-transcript.txt`. | `fixed in v0.1 scaffold` |
| L3 | Reset always reported success | Kit: `JudgeViewSection.tsx:21-25` fires `onResetMemory?.()` without awaiting and immediately shows success. Scaffold: `handleReset` awaits and branches on success/failure; the shell throws on non-OK responses. | The notice now reflects the real API result. | `fixed in v0.1 scaffold` |
| L4 | Step 04 diagram was cropped | Kit: `HowItWorksSection.tsx:62` uses `aspect-[420/220] object-cover` for a `920x200` viewBox. Scaffold: `src/components/HowItWorksSection.tsx:61-70` uses `object-contain h-auto` when `isWideDiagram`. | All five call labels are visible. | `fixed in v0.1 scaffold` |
| L5 | `<main>` wrapped only the hero | Kit: `<main>` opened and closed inside `OffByOneHero.tsx`. Scaffold: `LandingPageShell.tsx:106-115` owns the `<main>` landmark around all five sections; `ExperienceHome.tsx:166-334` does the same for the immersive route. | One valid main landmark per page. | `fixed in v0.1 scaffold` |
| L6 | Mobile navigation was missing | Kit nav was `hidden ... md:flex` with no fallback. Scaffold: `src/components/OffByOneHero.tsx:111,121` adds a `mobile-nav` toggle and panel. | Navigation exists below 768 px. | `fixed in v0.1 scaffold` |
| L7 | ARIA tabs were incomplete | Kit used `role="tablist"` / `role="tab"` with no `aria-controls` or tabpanels. Scaffold converts the chapter rail to a `role="group"` of `aria-pressed` buttons (`OffByOneHero.tsx:318-346`; `TheArcSection.tsx:91-104`), so no broken tab contract remains. | The control now matches what it does: a toggle group. | `fixed in v0.1 scaffold` |
| L8 | 301 hardcoded hex literals and 13 off-token colors | A `grep -o` count piped to `wc -l` returns 301 in the kit; the scaffold port carries 599 across `src/components/*.tsx`. The 24 distinct values include 13 outside the core token ramp (`#0B0E11`, `#0D1013`, `#0E1114`, `#14191E`, `#151A1F`, `#1B2228`, `#1C2228`, `#2E363E`, `#36404A`, `#3C4650`, `#8C96A0`, `#B8C1CA`, `#C8D1D9`, plus near-duplicate dark surfaces). | Token drift by construction; recoloring the brand requires a 301-site rewrite. | `open` |
| L9 | Six files are JPEG data with `.png` extensions | `01-section-mockups-hq/00-generative-style-guide.png` through `05-faq-and-footer-reference.png` all start with `ff d8 ff e0` (JPEG SOI + JFIF), not the PNG signature `89 50 4e 47`. | Mislabeled assets break image pipelines that trust extensions and look sloppy in a handoff kit. | `open` |
| L10 | 4.85 MB unused PNG hero image | `02-production-visual-assets/images/kitchen-landline-hero.png` is 4,849,063 B. Both hero components reference `kitchen-landline-hero.webp` (`OffByOneHero.tsx:178`); nothing references the PNG. | Dead weight in the repo and in any naive asset copy. | `open` |
| L11 | `pattern-procedural-topology.svg` is unused | `02-production-visual-assets/svg/pattern-procedural-topology.svg` (2,063 B) is not referenced by any component, JSON, or CSS. | Inventory noise; either use it or drop it. | `open` |
| L12 | Static sample telemetry conflicts with PRD targets | `offbyone-landing.en.json:261-285` shows p95 842 ms, p50 540 ms, TTS first byte 210 ms. PRD section 6.4 targets p50 ~850 ms total and p95 1500 ms. | Presented as live Judge View data, the numbers are fabricated and better than the engineering targets. A judge who compares them to the PRD sees a credibility gap. | `mitigated: SAMPLE badge until telemetry is real (D13)` |
| L13 | Demo actions point at `/judge` and use JSON export language | `offbyone-landing.en.json:293` labels the action `"Download Session Log JSON"`; `:291` and `:359` link to `/judge`. | Conflicts with the canonical `.txt` export and `?judge=1` decisions. | `fixed in v0.1 scaffold` |

---

## 4. Hero handoff audit

| ID | Finding | Evidence | Impact | Status |
| --- | --- | --- | --- | --- |
| H1 | Two hero components diverge | `off-by-one-hero-handoff/components/OffByOneHero.tsx` versus `off-by-one-full-landing-kit/03-react-nextjs-components/OffByOneHero.tsx` differ in 5 places: import source, `heroData.chapters` vs `heroData.theArc.chapters` (three occurrences), and a hardcoded `"LIVE"` vs `heroData.hero.telemetryDefaults.lineStatus`. | Two sources of truth for the most visible component; a fix in one will miss the other. | `fixed in v0.1 scaffold` |
| H2 | JSON schema mismatch | `off-by-one-hero-handoff/content/offbyone-hero.en.json:57` exposes a top-level `chapters` array. `off-by-one-full-landing-kit/04-content-and-tokens/offbyone-landing.en.json:107-113` nests it under `theArc.chapters`. | The handoff component cannot read the canonical landing JSON without edits. | `fixed in v0.1 scaffold` |
| H3 | Dead `#memory-graph` link (archived kit only) | The retired handoff JSON still sets a nav link to `#memory-graph` (`offbyone-hero.en.json:17`). The canonical `src/content/offbyone-landing.en.json:16-28` uses real section anchors (`/about#the-arc`, `/?judge=1`). | Nav links resolve in the app; only the archived kit retains the dead anchor. | `fixed in v0.1 scaffold` |
| H4 | Dead `/judge` route | Kit JSON linked to `/judge` (`offbyone-hero.en.json:21`; `offbyone-landing.en.json:291,359`). The scaffold adds `src/app/judge/page.tsx` with `redirect("/?judge=1")`, and canonical content links to `/?judge=1` directly. | Old links resolve; no 404. | `fixed in v0.1 scaffold` |
| H5 | Duplicate hero reference asset | `off-by-one-hero-handoff/assets/images/hero-reference-mockup.png` is 3,148,869 B and duplicates the mockup already shipped in `off-by-one-full-landing-kit/01-section-mockups-hq/01-hero-reference.png` (1,654,703 B). | Two copies of the same reference, one at nearly double the size. | `open` |
| H6 | Hero image duplicated at two sizes | `off-by-one-hero-handoff/assets/images/kitchen-landline-hero.png` is 1,343,861 B while the webp is 130,116 B; the full landing kit repeats both. | Keep the webp only; the PNGs are fallback cruft. | `open` |

---

## 5. PRD audit

### 5.1 State

| Item | Before | After |
| --- | --- | --- |
| Coverage | The old root `PRD*.md` stops at 127 lines, mid-code-block inside section 6.1. Sections 6.2-13 were missing entirely. | `docs/PRD.md` is complete through section 13, with sections 6.2-13 restored. |
| Formatting | Markdown autolinks inside `<Play>` and `<Connect>`; three stray triple-backtick fences; trailing `<ElicitationsGroup>` chat artifact. | TwiML uses plain URLs with `&amp;`; one code fence pair; artifact removed. |
| Milestones | Section 6.1 said "Dec 15-17"; section 12 said "Dec 15-21". | Section 6.1 now reads "Spine sprint (Dec 15-21; schema verification Dec 15-17)". |
| Acceptance | Jan 8 gate said 10 clean calls; section 13 said 20, with no relationship stated. | 10 is labelled the interim gate; 20 is labelled the submission bar. |
| Language | Mixed em/en dashes and typographic quotes. | English, ASCII hyphens only. |

### 5.2 Open conflicts between the PRD and the kits

| ID | Conflict | PRD says | Kit says | Status |
| --- | --- | --- | --- | --- |
| P1 | Call 1-2 interrupt sensitivity | Section 6.3: Calls 1-3 `low`. | Kit content says `medium` (`offbyone-landing.en.json:123,137` in the kit copy). Scaffold content now says `low` for chapters 1-3 (`src/content/offbyone-landing.en.json:136,150,164`) and `src/lib/state-machine.ts:28-42` matches. | `fixed in v0.1 scaffold` |
| P2 | Judge entry point | Section 7: `?judge=1` on `/`. | Landing links to `/judge` (`offbyone-landing.en.json:291,359`). | `fixed in v0.1 scaffold` |
| P3 | Root route | Section 7: `/` stays immersive with a single Pick Up button. | `LandingPageShell.tsx` is a full five-section marketing page intended for `/`. | `fixed in v0.1 scaffold` |
| P4 | Transcript export format | Section 7: `Export Transcript (.txt)`. | JSON label (`offbyone-landing.en.json:293`). | `fixed in v0.1 scaffold` |
| P5 | Sample telemetry | Section 6.4: p50 ~850 ms total, p95 < 1500 ms. | Judge View shows p95 842 ms and p50 540 ms as if measured (`offbyone-landing.en.json:261-285`). | `mitigated: SAMPLE badge until telemetry is real (D13)` |
| P6 | `flags_json` column | Section 5 schema list omits it. | v0.1 scaffold stores gate state in `flags_json`. | `fixed in v0.1 scaffold` (deviation justified in `docs/DECISIONS.md` D7) |

---

## 6. Prioritized remediation

### P0 - blocks a credible submission

| ID | Action | Evidence to close |
| --- | --- | --- |
| P0-1 | Superseded by D12: `/` is the Switchboard landing, `/call` is the product, `/judge` is the dashboard. | Routes render as specified; `/about` and `/?judge=1` redirect. |
| P0-2 | Retire `offbyone-hero.en.json`; one canonical `offbyone-landing.en.json` under `src/content/`. | Only one content JSON exists in `src/`; hero reads `theArc.chapters`. |
| P0-3 | Ship a working TwiML handler with valid XML. | `POST /twiml/voice` returns parseable XML; no Markdown autolinks; every `&` is `&amp;`. |
| P0-4 | Closed by core pages: the call stage's `Call by Phone` opens the PSTN modal and the judge controls are wired. | `/api/twilio/pstn` returns provisioned or unprovisioned with no fake number or QR; `.txt` export and reset report the real API result. |
| P0-5 | Fix the step 04 diagram frame. | `object-contain` or a matching aspect ratio; all five call labels visible at 320 px. |
| P0-6 | Add mobile navigation. | Nav usable at 320 px and 768 px. |
| P0-7 | Make judge telemetry real or clearly labelled sample. | Judge dashboard reads `/api/judge/session`; no fabricated numbers presented as live. |

### P1 - quality and accessibility

| ID | Action | Evidence to close |
| --- | --- | --- |
| P1-1 | Replace `text-[#C85A32]` with `#B24822` or `#E8845E` wherever the contrast ratio is below 4.5:1. | Automated contrast check passes on every text token. |
| P1-2 | Consolidate tokens: one CSS file, one Tailwind snippet, one JSON, same values. | Diff of token values across the three sources is empty. |
| P1-3 | Complete the ARIA tabs pattern. | Each tab has `aria-controls` and a matching `role="tabpanel"` with `id`. |
| P1-4 | Move all sections inside `<main>`. | One `<main>` per page; landmark audit passes. |
| P1-5 | Add `start_url` and `scope` to the web manifest. | Manifest validates. |
| P1-6 | Bundle the three fonts locally. | Build succeeds with network disabled. |
| P1-7 | Rename the six JPEG-mislabeled `.png` files or re-encode as real PNG. | `file` reports PNG for every `.png` in the kit. |
| P1-8 | Add badge and card variants to `OffByOneLogo`. | All shipped brand assets have a component equivalent. |

### P2 - hygiene

| ID | Action | Evidence to close |
| --- | --- | --- |
| P2-1 | Delete the 4.85 MB unused hero PNG and the duplicate reference mockup. | No unreferenced asset above 500 KB. |
| P2-2 | Use or delete `pattern-procedural-topology.svg`. | Every SVG has at least one reference. |
| P2-3 | Decide whether the zips stay in the repo. | Repo size budget documented; archives either removed or justified. |
| P2-4 | Annotate the intentional near-black surface ramp. | Token file lists the ramp explicitly instead of leaving 13 undocumented colors. |
| P2-5 | Reconcile the Call 1-2 sensitivity value in content and docs. | One value across PRD, JSON, and `CHAPTER_CONFIG`. |

---

## 6.1 Post-wave 4 status (2026-12-12)

Closed after the scaffold and the four build waves:

- B3 contrast: 14 normal-text failures -> 0. Seven large-text advisories remain,
  documented in `docs/TOKENS.md`.
- B4 manifest: `start_url` and `scope` present, validated.
- B5 fonts: nine local WOFF2 files and three OFL licenses; the build no longer
  contacts Google Fonts.
- B6 logo: `badge` and `card` variants shipped with SSR tests.
- L8 tokens: 18 off-token values -> 0; every raw hex is a named token.
- P1-3/P1-4/P1-5/P1-6/P1-7/P1-8: closed for the app surface.
- Rate limits: persistent SQLite table and transaction-based reservation.
- Transcript: full `text/plain` endpoint replaces the capped JSON export.
- Deployment: Docker image built and run; Caddy proxies `/ws`; healthcheck
  returns 200 with `db: ok`.
- Tests: 128 passing across unit, prompt, route, relay, and maintenance suites.

Still open: kit asset hygiene (L9-L11, H5-H6), sample telemetry instrumentation (L12),
live Twilio/Gemini/ElevenLabs verification (G1-G5), PSTN outbound callback panel, global
50 calls/day cap, a durable API limiter, and a measured p95. TwiML signature validation
and the `To` allowlist were closed later; see 6.5.

### 6.2 Dashboard and IA (IA v2.3)

- The Live Judge Dashboard now lives at `/judge`. `/` is the Switchboard landing,
  `/call` is the call experience, and `/about` and `/?judge=1` are permanent
  redirects to `/` and `/judge`.
- D12 supersedes the P0-1 route mapping. P0-1 stays closed for the old IA; the
  new route contract is recorded in `docs/DECISIONS.md` D12.
- P0-7 (sample telemetry presented as live) is mitigated, not closed: the
  dashboard is wired to `/api/judge/session` with 2.5-second polling and a sample
  fallback, and sample data carries a visible SAMPLE badge until real telemetry
  is wired.
- This note does not change the live-provider verification items (G1-G5): real
  Twilio, Gemini, and ElevenLabs calls remain unverified.
- Historical kit-audit rows (L13, H3, H4, P2) keep their v0.1 wording; D12 is the
  current route contract.

### 6.3 Core pages integration (IA v2.3)

- `/call` now uses `useCallSession` and `CallStageView` with a real Twilio Voice
  SDK controller and a text simulation fallback. `CallExperience` is retained
  for rollback only.
- `/ending` builds the dossier from stored data. `YOUR ENDING` appears only when
  `endingBranch` and `endingDelivered` agree; otherwise the page shows
  `PROJECTED` or `PREVIEW`. Evidence comes from real `memory_nodes`, and there is
  no five-call history table.
- `/docs` is a static, code-grounded architecture page. It documents six SQLite
  tables, the 2,000 ms LLM failover, TTS fallback through `/twiml/after`, the
  7,200-character context cap, the manual 30-day purge, real rate limits, and
  known gaps.
- `#call-pstn` reads `/api/twilio/pstn` and reports `provisioned` or
  `unprovisioned`. It shows no fake number or QR.
- The dashboard stepper is read-only and exposes `aria-current="step"`. No seed
  button is present; `/api/judge/seed` remains the only chapter seeding path.
- This note does not close G1-G5. Live Twilio, Gemini, and ElevenLabs
  verification remains open.

## 6.4 Security and access layer (P1, 2026-12-13)

The P1 access layer is implemented in the working tree. Code is not shipped in
this document; the modules and routes below are the contract.

Closed findings:

- **Unauthenticated browser session read and reset.** `/api/session/live`,
  `/summary`, `/dossier`, `/transcript`, `/reset`, `/api/simulate/turn`,
  `/api/twilio/token`, `/api/judge/session`, and `/api/judge/seed` now require a
  signed HttpOnly `obo_session` cookie bound to the requested
  `client:web_<uuid>` key. For a browser key without judge access, a missing or
  invalid cookie returns 401; a key outside the cookie binding returns 403.
  Implemented in `src/lib/session-cookie.ts`, `src/lib/auth-guard.ts`, and
  `src/app/api/session/bootstrap/route.ts`.
- **PSTN E.164 key as a bearer secret.** `/api/session/live?key=+1...` and the
  other session routes return 403 without judge access: a valid `obo_judge`
  cookie or a valid `x-judge-pin` header. A judge obtains the cookie through
  `POST /api/judge/unlock` with `JUDGE_ACCESS_KEY` (fallback `JUDGE_PIN`,
  timing-safe compare) and clears it with `POST /api/judge/lock`. Implemented in
  `src/app/api/judge/unlock/route.ts` and
  `src/app/api/judge/lock/route.ts`.
- **Unauthenticated simulate writes and token minting.** Both routes now require
  the signed session cookie. `/api/simulate/turn` and `/api/twilio/token` also
  have sliding-window limits.
- **Burst abuse of four API routes.** `/api/twilio/token` 20/min,
  `/api/simulate/turn` 30/min, `/api/session/reset` 10/min, and
  `/api/judge/unlock` 5/min return 429 with
  `{error:"RATE_LIMITED", retryAfterSeconds}` and `Retry-After`. Implemented in
  `src/lib/api-rate-limit.ts`.

Residual risks kept open:

- The API limiter is in-memory per Next process. It resets on restart and is not
  shared with the relay. It is not a durable or global cap.
- `/twiml/voice` now applies the `To` allowlist and both TwiML routes validate
  `X-Twilio-Signature`; see 6.5. The residual is bootstrap and token minting, not
  the destination.
- Twilio `X-Twilio-Signature` validation is implemented for a configured
  `TWILIO_AUTH_TOKEN`; see 6.5. A deployment with no token skips the check.
- `SESSION_COOKIE_SECRET` has an insecure development fallback. Production must
  set a long random value.
- The signed cookie is not a login wall and is not an account system. It binds a
  browser to one key; it does not stop a caller from bootstrapping many sessions.
- `POST /api/session/bootstrap` accepts and signs a well-formed
  `client:web_<uuid>` key, so a leaked browser key can still be exchanged for a
  cookie. The cookie blocks casual cross-site and URL replay, not key theft.
- Cookie values are stateless; there is no per-session revocation list. Rotating
  the secret invalidates every cookie.
- No live browser or PSTN test has been recorded for the new layer yet. The
  statuses above are code and contract status, not live evidence.

### 6.5 TwiML hardening and Security & Access tab (2026-12-13)

Closed findings:

- **T8, webhook forgery.** `/twiml/voice` and `/twiml/after` validate
  `X-Twilio-Signature` (HMAC-SHA1 over the full URL plus POST params sorted by
  name) when `TWILIO_AUTH_TOKEN` is configured. A missing or invalid signature
  returns `403` before `getOrCreateSession`, so no junk row is written. Skip
  happens only when no auth token is set or `TWILIO_VALIDATE_SIGNATURE=0`.
  Implemented in `src/lib/twilio-signature.ts`.
- **T1, `To` allowlist gap.** `/twiml/voice` accepts `client:web_` identities,
  `TWILIO_PHONE_NUMBER`, and E.164 prefixes from `TWILIO_ALLOWED_TO_PREFIXES`
  (default `+1,+44,+61,+65,+62`). A disallowed `To` gets a short `<Say>` and
  `<Hangup>` with no session and no ConversationRelay. Implemented in
  `src/lib/twilio-allowlist.ts`.
- **Security visibility.** `/judge` has a `Security & Access` tab
  (`src/components/security/SecurityAccessView.tsx`, built by
  `buildSecurityAccessData` in `src/lib/security-access.ts`) backed by real route
  responses: session integrity, rate-limit policy, PSTN unlock and lock, public
  browser session, client-observed audit events, and an enforced-endpoint matrix.
  D19 records the decision.

T1 remains open as a residual, but not for destination control:

- `POST /api/session/bootstrap` is open, so a caller can mint many browser keys.
- The API limiter is in-memory per Next process and resets on restart.
- There is no global 50 calls/day cap; the 20/day cap covers outbound callbacks
  only.
- Signature validation is skipped when `TWILIO_AUTH_TOKEN` is empty.
- The `/judge` tab and the signed and unsigned TwiML paths have no recorded live
  proof yet. Run the Devpost test steps on the deployment before claiming them.

---

## 7. Definition of done

- [ ] A fresh clone with `SIMULATION_MODE=1` builds and serves `/`, `/call`, `/ending`, `/docs`, and `/judge`; `/about` and `/?judge=1` return permanent redirects.
- [ ] Only one landing content JSON exists in `src/content/`, and no component imports `offbyone-hero.en.json`.
- [ ] `POST /twiml/voice` returns valid XML with plain URLs and escaped ampersands.
- [ ] No dead controls: every button in the hero, judge dashboard, and footer either works or is removed.
- [ ] Judge telemetry is live or explicitly labelled as sample data.
- [ ] Contrast passes 4.5:1 for all normal text at 320 px and desktop.
- [ ] Tabs expose `aria-controls`, panels, and keyboard behavior; one `<main>` per page.
- [ ] Mobile navigation exists below 768 px.
- [ ] No JPEG data behind a `.png` extension; no unreferenced asset over 500 KB.
- [ ] PWA manifest has `start_url` and `scope`.
- [ ] Fonts are bundled and the build passes offline.
- [ ] `docs/PRD.md`, `docs/DECISIONS.md`, and the shipped code agree on routes, pacing, export format, ending dossier policy, and the `flags_json` deviation.
- [ ] Session reads and resets require the signed cookie; PSTN keys return 403 without judge unlock; a burst returns 429 with `Retry-After`.
- [ ] Unsigned `/twiml/voice` and `/twiml/after` return 403 when `TWILIO_AUTH_TOKEN` is set; a disallowed `To` returns a spoken rejection with no session.
- [ ] No em or en dashes in source, content, or docs.

# Master Prompt for AI Coding Agent: Assemble Complete Off by One Landing Page

Paste everything below the horizontal rule into Cursor, Claude Code, or Windsurf after copying the folders from `off-by-one-full-landing-kit-hq.zip` and `off-by-one-brand-kit-hq.zip` into your Next.js project.

---

Read `AGENTS.md` and `FULL_LANDING_SPEC.md` first. Assemble the complete 5-section Awwwards landing page for **Off by One** (Twilio Voice AI Hackathon, Track 2: The Voice-First NPC) using the pre-built assets and components in this kit.

### 1. FILE PLACEMENT
- Copy `02-production-visual-assets/images/kitchen-landline-hero.webp` to `public/assets/images/`.
- Copy all SVGs from `02-production-visual-assets/svg/` to `public/assets/svg/`.
- Copy `04-content-and-tokens/offbyone-landing.en.json` to `src/content/offbyone-landing.en.json`.
- Import `04-content-and-tokens/design-tokens.css` in `src/app/globals.css` and merge `tailwind.theme.snippet.ts` into your Tailwind config.
- Configure `Instrument_Serif`, `Plus_Jakarta_Sans`, and `JetBrains_Mono` in `src/app/layout.tsx` via `next/font/google`.
- Place the 5 components from `03-react-nextjs-components/` into `src/components/` and mount `LandingPageShell.tsx` in `src/app/page.tsx`.
- Replace the inline fallback SVG logo inside `OffByOneHero.tsx` and `FaqAndFooterSection.tsx` with `<OffByOneLogo variant="compact" theme="dark" size={30} />` from `off-by-one-brand-kit-hq.zip`.

### 2. INTERACTIVE & BACKEND WIRING
- Connect `onAnswerCall` to your Twilio Voice JS SDK browser client (`/call`) and `onResetMemory` to `POST /api/session/reset`.
- Keep the Judge View section synced with live SQLite memory nodes, transition gates, and p50/p95 telemetry when an active `client:web_<uuid>` session exists, falling back cleanly to the sample readout in `offbyone-landing.en.json` before a judge starts a call.
- Use `01-section-mockups-hq/01..05-*.png` and `full-landing-page-vertical-flow.webp` as your visual parity references.

### 3. STRICT VERIFICATION BEFORE REPORTING DONE
Confirm **0 violations** across `src/` and `public/assets/svg/`:
1. Zero occurrences of `rounded-full`.
2. Zero occurrences of em dash or en dash.
3. Zero fake testimonials, login walls, pricing tables, or stored-audio claims.
4. Mandatory disclosure `AI VOICE EXPERIENCE | LIVE TRANSCRIPT ENABLED | NO AUDIO STORED` visible in Hero and Footer.
5. Full keyboard accessibility and zero horizontal scroll from `320px` to `1440px`.

# Master Prompt for AI Coding Agent: Off by One Awwwards Hero & Landing Shell

Paste everything below the horizontal rule into Cursor, Claude Code, or Windsurf after copying the files from `off-by-one-brand-kit-hq.zip` and `off-by-one-hero-handoff-kit.zip` into your Next.js repo.

---

Read `AGENTS.md` and `HERO_SPEC.md` first before writing any code. Build the Awwwards-grade Hero Section and Top Navbar for **Off by One** (Track 2: The Voice-First NPC, Twilio Voice AI Hackathon) using the A24 Cinematic Editorial + Teenage Engineering Acoustic Instrument + Swiss `1px` Hairline Grid architecture.

### 1. ASSET & CODE INTEGRATION
1. Copy `off-by-one-brand-kit/03-favicons-pwa/*` to `public/` and `off-by-one-brand-kit/04-social-and-brand-sheet/og-image-1200x630.png` to `public/og-image.png`.
2. Copy `off-by-one-brand-kit/05-code-and-tokens/OffByOneLogo.tsx` to `src/components/brand/OffByOneLogo.tsx` and import `design-tokens.css` in `src/app/globals.css`.
3. Copy `off-by-one-hero-handoff/assets/images/kitchen-landline-hero.webp` to `public/assets/images/` and `assets/svg/obsidian-hairline-grid.svg` to `public/assets/svg/`.
   - Optional upgrade: If the user provides the standalone 4:3 clean coastal kitchen photograph generated alongside this kit, save it as `public/assets/images/kitchen-landline-hero.webp`.
4. Copy `content/offbyone-hero.en.json` to `src/content/offbyone-hero.en.json`.
5. Configure fonts and metadata in `src/app/layout.tsx` using `snippets/layout.fonts.tsx` (`Instrument_Serif`, `Plus_Jakarta_Sans`, `JetBrains_Mono`).
6. Integrate `components/OffByOneHero.tsx` into `src/app/page.tsx`, replacing the inline fallback SVG mark in the navbar with `<OffByOneLogo variant="compact" theme="dark" size={30} ringing={isRinging} />`.

### 2. INTERACTIVE BEHAVIORS TO WIRE UP
- **5-Call Architectural Chapter Rail:** Clicking or navigating with `ArrowLeft`/`ArrowRight` across `01 SUSPICION` through `05 RESOLUTION` must smoothly update:
  1. The Hero eyebrow (`CALL XX OF 05 / CHAPTER / VOICE-FIRST FICTION`)
  2. The primary CTA label (`Answer Call 01` .. `Answer Call 05`)
  3. The live telemetry bar (`TRUST: XX/100 | MEMORY NODES: XX | LIVE`)
  4. The bottom cue line and deterministic server gate readout (`GATE: caller_name != null`, etc.)
- **Acoustic Signal Meter:** Keep the 36 razor-sharp `2px` vertical audio bars responsive to the `INCOMING / KITCHEN LANDLINE` state (or real Web Audio API `AnalyserNode` amplitude once Twilio Voice JS SDK browser audio connects!).
- **Single Dominant CTA Hierarchy:** Keep `Answer Call 01` in the Hero as the ONLY solid terracotta (`#B24822` hover `#C85A32`) button above the fold. Keep `Call by Phone` and `Open Line` in the navbar flat and outlined.

### 3. STRICT VERIFICATION BEFORE REPORTING DONE
Run codebase searches and confirm **0 violations**:
1. Zero occurrences of `rounded-full` in any landing/hero component.
2. Zero occurrences of em dash (`\u2014`) or en dash (`\u2013`) across `src/` and `public/assets/svg/`.
3. Zero fabricated lore (no "house burned down", no login walls, no stored audio claims, no chatbot greeting copy).
4. Mandatory disclosure `AI VOICE EXPERIENCE | LIVE TRANSCRIPT ENABLED | NO AUDIO STORED` visible above the fold.
5. Full keyboard operability and zero horizontal scroll across `320px` to `1440px`.

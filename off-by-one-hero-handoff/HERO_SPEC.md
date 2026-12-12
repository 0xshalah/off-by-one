# HERO_SPEC.md: Off by One Awwwards Hero Architecture

## 1. Visual System
- **Style:** A24 Cinematic Editorial + Teenage Engineering Acoustic Instrument + Swiss `1px` Hairline Grid.
- **Surface:** Deep Coastal Obsidian `#111417` with `assets/svg/obsidian-hairline-grid.svg` (`96px` grid).
- **Structural Lines:** `1px solid #262C33` dividing Navbar, Left/Right Hero columns, Acoustic Signal Bar, and the flush 5-Call Chapter Rail.
- **Palette:**
  - Canvas: `#111417` | Elevated Panel: `#161B20` | Hairline: `#262C33`
  - Primary Text: `#EFECE6` (Warm Archival Paper) | Secondary Text: `#A6B0B9` | Muted Telemetry: `#7C8792`
  - Signal Accent: `#C85A32` (Landline Terracotta) | Accessible Button Fill (white text): `#B24822` (hover `#C85A32`)

## 2. Above-the-Fold Grid (Fits Cleanly Inside 1366x768 & 1440x900)
1. **Top Hairline Navbar (`h-16`):**
   - Left: `<OffByOneLogo variant="compact" theme="dark" size={30} ringing={isRinging} />`
   - Center: `The Arc`, `Memory Graph`, `Judge View`
   - Right: Flat outlined `Call by Phone` + outlined `Open Line` (keeps solid terracotta exclusive to Hero CTA).
2. **Main Hero Asymmetric 2-Column Split (`lg:grid-cols-12`, divided by `1px` vertical border):**
   - **Left (`lg:col-span-6`):**
     - Eyebrow with vertical terracotta accent strip (`border-l-2 border-[#C85A32]`): `CALL 01 OF 05 / SUSPICION / VOICE-FIRST FICTION` (updates dynamically when clicking chapters in the bottom rail).
     - Monumental Serif Headline (`Instrument Serif`): `An off-by-one misdial.` / `A stranger who ` + italic `#C85A32` `remembers.`
     - Grounded 2-3 line narrative subcopy from `content/offbyone-hero.en.json`.
     - Primary solid terracotta CTA (`Answer Call 01 ->`) + Secondary outlined monospace button (`Dial via Browser`).
     - Crisp monospace transparency disclosure: `AI VOICE EXPERIENCE | LIVE TRANSCRIPT ENABLED | NO AUDIO STORED`.
   - **Right (`lg:col-span-6`):**
     - **A24 Coastal Kitchen Frame:** `assets/images/kitchen-landline-hero.webp` (zero browser chrome, zero 3D tilt) with two sharp-cornered Swiss instrument tags:
       - Top-left: Square terracotta indicator + `INCOMING / KITCHEN LANDLINE` (click to toggle simulated ringing state).
       - Bottom-right: `BOX #04: 8920 -> 8921 (+1)`.
     - **Teenage Engineering Acoustic Signal Strip (directly below photo, separated by `1px` hairline):**
       - 36 razor-sharp `2px` vertical audio bars (`#C85A32` active left zone + `#55616D` standby right zone) that animate smoothly when line/ringing is active (disabled under `prefers-reduced-motion`).
       - Right-aligned monospace live telemetry (`TRUST: 10/100 | MEMORY NODES: 00 | LIVE`), updating dynamically as the user previews Chapters `01` through `05`.
     - **Compact Chapter Cue Strip:** Shows the selected chapter's in-character cue line and code-enforced transition gate (`GATE: caller_name != null`) for instant Devpost judge clarity.
3. **Bottom Flush 5-Call Architectural Chapter Rail (`grid-cols-5` on desktop, horizontal scroll/wrap on mobile):**
   - Five hairline-separated cells: `01 SUSPICION`, `02 CURIOSITY`, `03 THE FAVOR`, `04 TROUBLE`, `05 RESOLUTION`.
   - Active cell gets a sharp `2px` top terracotta border (`border-t-2 border-t-[#C85A32]`) and `#EFECE6` ink; inactive cells use `#7C8792` hover `#EFECE6`.

## 3. Definition of Done Checklist
- [ ] `0` occurrences of `rounded-full` across all Hero & Navbar files.
- [ ] `0` occurrences of em dash or en dash across all `src/` and `content/` files.
- [ ] Only ONE solid terracotta CTA above the fold (`Answer Call 01`).
- [ ] All 5 chapters in the bottom rail are interactive via click and keyboard (`ArrowLeft`/`ArrowRight`), updating eyebrow, telemetry, and cue line.
- [ ] Transparency line (`AI VOICE EXPERIENCE | LIVE TRANSCRIPT ENABLED | NO AUDIO STORED`) is visible above the fold.
- [ ] Tested cleanly at `320px`, `768px`, `1280x720`, `1366x768`, and `1440x900`.

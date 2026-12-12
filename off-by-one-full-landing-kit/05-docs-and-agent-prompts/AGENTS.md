# AGENTS.md: Full Landing Page Guardrails for Off by One

Read this file BEFORE writing or editing any code for the `Off by One` landing page.

## 1. Visual Architecture (Awwwards Anti-AI-Slop)
- **Zero Capsules (`rounded-full` = 0):** Never use pill buttons, pill badges, pill tabs, or circular dots. Use sharp corners (`0px` to `3px`), `1px` architectural hairlines (`#262C33`), vertical accent strips (`border-l-2 border-[#C85A32]`), and square indicators (`w-2 h-2 rounded-none`).
- **Zero Em Dashes & En Dashes:** Never use Unicode em dash or en dash anywhere in TSX, JSON, CSS, SVG, or metadata. Use periods, commas, colons (`:`), pipes (`|`), slashes (`/`), or ASCII hyphens (`-`) for compound words.
- **Zero Generic AI Tropes:** No purple gradients, no neon glow, no cartoon microphones, no testimonials/fake client logos, no pricing cards, no login forms.
- **Exact Brand Identity:** Use `<OffByOneLogo />` from `off-by-one-brand-kit-hq.zip` and the unified Obsidian `#111417` + Warm Archival Paper `#EFECE6` + Landline Terracotta `#C85A32` (button AA `#B24822`) palette.

## 2. Strict PRD v2.1 Fidelity
- **Source of Truth:** Import all copy, chapters, transition gates, endings, and FAQs from `04-content-and-tokens/offbyone-landing.en.json`.
- **Single Call Leg & No Login Walls:** Never add signup/login modals, DTMF menus, or audio recording downloads.
- **Mandatory Transparency:** Display `AI VOICE EXPERIENCE | LIVE TRANSCRIPT ENABLED | NO AUDIO STORED` above the fold and in the footer.
- **Accessibility (WCAG 2.2 AA):** Full keyboard navigation across Navbar, Hero 5-Call Chapter Rail, `#the-arc` chapter selector, and Judge Actions; contrast >= 4.5:1; zero horizontal scroll on `320px` to `1440px`; honor `prefers-reduced-motion`.

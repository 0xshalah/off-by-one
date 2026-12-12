# AGENTS.md: Strict Guardrails for Off by One Landing Page & UI

Read this file BEFORE writing or editing any UI code for `Off by One`.

---

## 1. Visual Architecture: Anti-AI-Slop & Zero Capsules
- **ZERO `rounded-full` anywhere:** Never use pill badges, capsule buttons, pill tabs, or circular status dots. Use sharp architectural geometry (`rounded-none`, `rounded-[2px]`, max `rounded-[3px]` on interactive buttons), `1px` hairlines (`#262C33`), vertical accent strips (`border-l-2 border-[#C85A32]`), and sharp square status indicators (`w-2 h-2 rounded-none`).
- **ZERO Em Dashes & En Dashes:** Never put `\u2014` or `\u2013` anywhere in UI copy, JSON, TSX, SVG, or metadata. Use periods, commas, colons (`:`), slashes (`/`), pipes (`|`), or ASCII hyphens (`-`) for compound words (`off-by-one`, `voice-first`, `real-time`).
- **ZERO SaaS/AI Clichés:** No purple/indigo gradients, no neon glow halos, no cartoon microphones, no floating chat bubbles, no 3D card tilt.
- **Single Dominant CTA Hierarchy Above the Fold:** Only ONE button above the fold may use solid terracotta (`#C85A32` / accessible `#B24822` with `#FFFFFF` text): the Hero primary CTA (`Answer Call 01`). Navbar right actions (`Call by Phone`, `Open Line`) MUST remain flat outlined rectangular controls so visual focus locks onto the Hero CTA.
- **Exact Brand Logo:** Always import `<OffByOneLogo />` from `off-by-one-brand-kit-hq.zip` (`variant="compact" theme="dark" size={30}` in the navbar). Never substitute a generic icon.

## 2. Narrative & Domain Faithfulness (PRD v2.1)
- **Source of Truth:** Import all Hero copy and 5-chapter metadata from `content/offbyone-hero.en.json`.
- **Character & Premise:** Mira Halvorsen, 41, archivist, alone in a cold coastal town, packing up her late father's house before deciding whether to sell it, calling from his old kitchen landline after misdialing a smudged number off a cardboard box.
- **FORBIDDEN Hallucinations:**
  - Never invent melodrama not in the PRD (e.g., "the house burned down", murder mystery, detective noir tropes, horror static).
  - Never show chatbot assistant phrases ("How can I help you today?", "Ask Mira anything!").
  - Never show login walls, signup buttons, IVR menus, DTMF keypads, or audio recording download buttons (PRD Section 3 Non-Goals: single call leg only, no login walls, no audio recording stored, transcript text only with 30-day TTL).
- **Mandatory Transparency Line:** Always display `AI VOICE EXPERIENCE | LIVE TRANSCRIPT ENABLED | NO AUDIO STORED` cleanly beneath the Hero CTA before any call begins.

## 3. Accessibility & Performance (WCAG 2.2 AA)
- **Contrast:** Verify >= 4.5:1 for all text. Use `#EFECE6` primary ink and `#A6B0B9` secondary ink on `#111417`. For solid terracotta buttons with white text, use `#B24822` (contrast > 5.0:1) or `#C85A32` with bold `15px+` / dark `#111417` ink.
- **Keyboard Navigation:** All navbar links, Hero CTAs, the acoustic ring toggle, and the 5-call Chapter Rail (`role="tablist"` with `ArrowLeft`/`ArrowRight`) must be fully keyboard operable with visible `focus-visible:outline-2 focus-visible:outline-[#C85A32]`.
- **Reduced Motion:** Respect `prefers-reduced-motion: reduce` for acoustic signal bars and logo ringing pulse.
- **Responsive:** Zero horizontal page scroll across `320px`, `360px`, `768px`, `1024px`, `1366px`, and `1440px`.

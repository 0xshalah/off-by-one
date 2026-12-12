# FULL_LANDING_SPEC.md: Off by One 5-Section Landing Page Blueprint

## Section Order (Top to Bottom)
1. **01 / Hero (`#top`, `OffByOneHero.tsx`):** Sticky hairline navbar, editorial serif headline (`An off-by-one misdial. A stranger who remembers.`), single solid terracotta CTA (`Answer Call 01`), A24 coastal kitchen photograph (`kitchen-landline-hero.webp`), 36-bar acoustic signal strip, and flush 5-Call Architectural Chapter Rail.
2. **02 / How It Works (`#how-it-works`, `HowItWorksSection.tsx`):** 4-column hairline grid (`01 INITIATION`, `02 TURN-TAKING`, `03 EXTRACTION`, `04 CALLBACK & BRANCH`) with crisp custom vector SVG diagrams (`diagram-01..04`) and stack/TTL telemetry footer strip.
3. **03 / The Arc (`#the-arc`, `TheArcSection.tsx`):** Asymmetric 8/4 split combining the hairline Trust Trajectory chart (`10 -> 25 -> 40 -> 55 -> 80/55/35`), 5 interactive chapter cards with deterministic server gates (`caller_name != null`, `fact_count >= 1`, `opinion_captured == true`, `calmed || escalated`, `ending_delivered == true`), and 3 Terminal Ending cards (`Keeps the House`, `Postpones the Sale`, `Signs Flatly`).
4. **04 / Judge View (`#judge-view`, `JudgeViewSection.tsx`):** Technical Proof replacement for generic social proof: 3-column live inspector covering SQLite WAL Memory Graph, Deterministic State Machine & Relay Event Stream, and p50/p95 Latency Telemetry + Judge Actions (`Open Live Judge Dashboard`, `Reset Memory State`, `Download Session Log JSON`).
5. **05 / FAQ & Footer (`#faq` & `<footer>`, `FaqAndFooterSection.tsx`):** 4 sharp hairline columns answering voice privacy (no audio stored, 30-day text TTL), no-login UUID/E.164 isolation, memory & AI disclosure, and reset/replay, followed by a minimalist 4-column architectural footer.

## Note on Language Consistency
The visual mockup `05-faq-and-footer-reference.png` shows Indonesian FAQ body text for drafting clarity, while the Hero, How It Works, The Arc, Judge View, and PRD are in English for Devpost judging. `04-content-and-tokens/offbyone-landing.en.json` provides 100% consistent English across all 5 sections, and `offbyone-faq.id.json` is included if you prefer an Indonesian FAQ variant.

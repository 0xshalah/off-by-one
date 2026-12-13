# Accessibility and Design-Token Audit

Snapshot: 2026-12-12. Scope: `src/components`, `src/app`, `tailwind.config.ts`,
`src/app/globals.css`, and the brand-kit token files.

This wave did not change any component, CSS, config, or existing document. The
two audit scripts are new and read-only. A later wave applies the fixes below.

## 1. Verdict

| Area | Result | Exit code |
| --- | --- | --- |
| Contrast (`scripts/check-contrast.mjs`) | FAIL: 14 normal-text pairs below 4.5:1 | 1 |
| Tokens (`scripts/check-tokens.mjs`) | FAIL: 18 off-token colors, 69 occurrences | 1 |
| Keyboard and focus | Mostly sound; 2 focus regressions, no skip link | n/a |
| Landmarks and headings | One `<main>` per route; no banner on `/about` | n/a |
| Motion | `prefers-reduced-motion` covered globally; mascot motion is opt-in | n/a |
| Responsive | No clipping found; header and hero-height risks at 768-1366 | n/a |

Headline findings:

1. `#55616D` is used as text on dark surfaces at 2.84:1 to 2.99:1. Nine
   normal-text sites fail WCAG AA. This is the single worst offender.
2. Five solid terracotta CTAs use `hover:bg-[#C85A32]` with white text. White
   on `#C85A32` is 4.23:1, so every hover state fails 4.5:1.
3. `#C85A32` text on `#111417` is 4.37:1. It currently appears only inside
   large display headings (48px to 66px), where the 3:1 large-text floor
   applies, so the script records it as advisory. It still fails the 4.5:1
   house rule in `docs/ARCHITECTURE.md` section 5 and is fragile for reuse.
4. The two text inputs use `focus:outline-none`, which removes the global
   `:focus-visible` ring and leaves only a 1px border color change.
5. No skip link exists on any route.
6. The transcript region does not announce new turns to assistive technology.
7. 18 off-token colors account for 69 raw hex occurrences, so a palette change
   still requires a multi-file rewrite.

## 2. How to reproduce

```bash
node scripts/check-contrast.mjs
node scripts/check-tokens.mjs
```

Both scripts support `--json` for CI. `check-tokens.mjs` accepts `--allow` to
report off-token colors without failing the build.

```bash
node scripts/check-contrast.mjs --json
node scripts/check-tokens.mjs --json
node scripts/check-tokens.mjs --allow
```

Current exit codes: contrast `1`, tokens `1`, tokens with `--allow` `0`.

## 3. Contrast audit

### 3.1 Method

- Core palette: `#111417`, `#13171B`, `#161B20`, `#EFECE6`, `#FFFFFF`,
  `#55616D`, `#7C8792`, `#A6B0B9`, `#B8C1CA`, `#C85A32`, `#E8845E`,
  `#B24822`, `#262C33`, `#36404A`.
- Scans `src/**/*.tsx` and `src/**/*.css` for `text-[#hex]`, `bg-[#hex]`,
  `border-[#hex]`, `text-obo-*`, `bg-obo-*`, and `text-white`.
- Infers the parent background from JSX indentation and from attribute lines
  merged into their opening tag. Alpha backgrounds are composited over the
  inherited surface. `hover:bg-*` is evaluated as a second surface.
- Normal text uses 4.5:1. Large text (24px and up, or 18.66px and up when bold)
  uses 3:1.
- `aria-hidden` lines are treated as decorative. `disabled:*` colors are
  treated as inactive controls. Pairs with no inferable background are reported
  as unknown, not failed.
- This is a heuristic. It does not render the page and cannot resolve colors
  returned from helper functions.

### 3.2 Palette contrast on the three dark surfaces

| Foreground | on `#111417` | on `#13171B` | on `#161B20` |
| --- | --- | --- | --- |
| `#EFECE6` paper | 15.67 | 15.27 | 14.70 |
| `#FFFFFF` white | 18.48 | 18.01 | 17.33 |
| `#B8C1CA` | 10.14 | 9.88 | 9.51 |
| `#A6B0B9` | 8.39 | 8.17 | 7.87 |
| `#7C8792` | 5.05 | 4.92 | 4.74 |
| `#55616D` | 2.92 | 2.84 | 2.74 |
| `#E8845E` | 6.95 | 6.77 | 6.51 |
| `#C85A32` | 4.37 | 4.26 | 4.10 |
| `#B24822` | 3.38 | 3.30 | 3.17 |

`#55616D` fails 4.5:1 and also fails the 3:1 non-text floor. It is not a text
color on any dark surface. `#C85A32` clears 3:1 but not 4.5:1. `#B24822` is a
background token, not a foreground token.

### 3.3 Normal-text failures (14)

Sorted by ratio, exactly as printed by the script.

| # | File:line | Utility | Foreground on background | Ratio | State | Fix |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `src/components/CallExperience.tsx:495` | `text-[#55616D]` | `#55616D` on `#13171B` | 2.84 | base, 10px | `text-[#7C8792]` (4.92) |
| 2 | `src/components/CallExperience.tsx:466` | `placeholder:text-[#55616D]` | `#55616D` on `#111417` | 2.92 | base, 14px | `placeholder:text-[#7C8792]` (5.05) |
| 3 | `src/components/ExperienceHome.tsx:305` | `text-[#55616D]` | `#55616D` on `#111417` | 2.92 | base, 12px | `text-[#7C8792]` (5.05) |
| 4 | `src/components/ExperienceHome.tsx:310` | `text-[#55616D]` | `#55616D` on `#111417` | 2.92 | base, 10px | `text-[#7C8792]` (5.05) |
| 5 | `src/components/JudgePanel.tsx:585` | `placeholder:text-[#55616D]` | `#55616D` on `#111417` | 2.92 | base, 11px | `placeholder:text-[#7C8792]` (5.05) |
| 6 | `src/components/JudgePanel.tsx:409` | `text-[#55616D]` | `#55616D` on `#0E1114` | 2.99 | base, 10px | `text-[#7C8792]` (5.17) |
| 7 | `src/components/JudgePanel.tsx:514` | `text-[#55616D]` | `#55616D` on `#0E1114` | 2.99 | base, 10px | `text-[#7C8792]` (5.17) |
| 8 | `src/components/JudgePanel.tsx:595` | `text-[#55616D]` | `#55616D` on `#0E1114` | 2.99 | base, 10px | `text-[#7C8792]` (5.17) |
| 9 | `src/components/JudgePanel.tsx:634` | `text-[#55616D]` | `#55616D` on `#0E1114` | 2.99 | base, 10px | `text-[#7C8792]` (5.17) |
| 10 | `src/components/CallExperience.tsx:425` | `text-white` on `hover:bg-[#C85A32]` | `#FFFFFF` on `#C85A32` | 4.23 | hover, 12px | `hover:bg-[#E8845E] hover:text-[#111417]` (6.95) |
| 11 | `src/components/ExperienceHome.tsx:190` | `text-white` on `hover:bg-[#C85A32]` | `#FFFFFF` on `#C85A32` | 4.23 | hover, 14px | `hover:bg-[#E8845E] hover:text-[#111417]` (6.95) |
| 12 | `src/components/FaqAndFooterSection.tsx:159` | `text-white` on `hover:bg-[#C85A32]` | `#FFFFFF` on `#C85A32` | 4.23 | hover, 12px | `hover:bg-[#E8845E] hover:text-[#111417]` (6.95) |
| 13 | `src/components/JudgeViewSection.tsx:222` | `text-white` on `hover:bg-[#C85A32]` | `#FFFFFF` on `#C85A32` | 4.23 | hover, 14px | `hover:bg-[#E8845E] hover:text-[#111417]` (6.95) |
| 14 | `src/components/OffByOneHero.tsx:199` | `text-white` on `hover:bg-[#C85A32]` | `#FFFFFF` on `#C85A32` | 4.23 | hover, 14px | `hover:bg-[#E8845E] hover:text-[#111417]` (6.95) |

Notes:

- `#7C8792` is the minimal-change replacement for `#55616D`: it preserves the
  muted hierarchy and clears 4.5:1 on all three surfaces (4.74 to 5.05).
  `#A6B0B9` is the safer choice for anything a judge must read (7.87 to 8.39).
- The five hover failures share one cause: the resting button is `#B24822`
  (white 5.46:1) and the hover swaps to the lighter `#C85A32` (white 4.23:1).
  Either keep `#B24822` on hover and add a border change, or move the hover
  surface to `#E8845E` with `#111417` text.
- `disabled:text-[#55616D]` at `CallExperience.tsx:425` and `:434` is skipped
  by the rule set because inactive controls are exempt. It is still nearly
  invisible; see P2.

### 3.4 Advisory: `#C85A32` text at 4.37:1

These are large display accents, so they pass the 3:1 floor for large text.
They fail the stricter 4.5:1 rule that `docs/ARCHITECTURE.md` section 5 sets
for normal text, and they fail outright if reused at body size.

| File:line | Utility | Ratio | Size | Recommendation |
| --- | --- | --- | --- | --- |
| `src/components/CallExperience.tsx:392` | `text-[#C85A32]` | 4.37 | 60px | `text-[#E8845E]` (6.95) |
| `src/components/ExperienceHome.tsx:176` | `text-[#C85A32]` | 4.37 | 66px | `text-[#E8845E]` (6.95) |
| `src/components/FaqAndFooterSection.tsx:48` | `text-[#C85A32]` | 4.37 | 58px | `text-[#E8845E]` (6.95) |
| `src/components/HowItWorksSection.tsx:35` | `text-[#C85A32]` | 4.37 | 58px | `text-[#E8845E]` (6.95) |
| `src/components/JudgeViewSection.tsx:92` | `text-[#C85A32]` | 4.37 | 58px | `text-[#E8845E]` (6.95) |
| `src/components/OffByOneHero.tsx:186` | `text-[#C85A32]` | 4.37 | 66px | `text-[#E8845E]` (6.95) |
| `src/components/TheArcSection.tsx:61` | `text-[#C85A32]` | 4.37 | 58px | `text-[#E8845E]` (6.95) |

`text-[#C85A32]` on `CallExperience.tsx:408`, `OffByOneHero.tsx:300`,
`ExperienceHome.tsx:261`, and `TheArcSection.tsx:202` is applied to
`aria-hidden` Lucide icons, not text, and is correctly skipped.

The small MIRA role label cited in `docs/PROJECT_AUDIT.md` B3 is now
`text-[#E8845E]` at `CallExperience.tsx:543` (6.95:1 on `#111417`) and passes.
The only remaining `text-[#C85A32]` text in `CallExperience` is the large h1
accent at `:392` listed above.

Recommendation: use `#E8845E` for every terracotta text accent. Keep `#C85A32`
for fills, borders, and the active rail indicator. This removes the 4.37
borderline entirely and matches the existing soft-accent usage.

### 3.5 Unknown backgrounds (4)

`JudgePanel.tsx:52`, `:54`, `:56`, and `:58` are `gateTone()` return values.
The function returns a class string, so the scanner cannot see the call site
background. The values are applied at `JudgePanel.tsx:403` inside a
`bg-[#0E1114]` section:

- `#E8845E` on `#0E1114` is about 7.1:1, pass.
- `#A6B0B9` on `#0E1114` is 8.60:1, pass.
- `#7C8792` on `#0E1114` is 5.17:1, pass.

No action required beyond documenting the heuristic gap.

### 3.6 Skipped pairs (14)

- 2 disabled control colors: `CallExperience.tsx:425` and `:434`.
- 12 decorative `aria-hidden` values: separators and icons in `OffByOneHero`,
  `ExperienceHome`, `CallExperience`, `TheArcSection`, and others.

## 4. Keyboard and focus audit

| Surface | Controls | Keyboard behavior | Evidence | Finding |
| --- | --- | --- | --- | --- |
| Hero chapter rail | 5 buttons, `role="group"`, `aria-pressed` | Roving tabindex, ArrowLeft/ArrowRight/Home/End, focus follows selection | `OffByOneHero.tsx:35-53`, `:319-361` | Good. Up/Down not handled, unlike `TheArcSection`. |
| Arc chapter cards | 5 buttons, `role="group"`, `aria-pressed` | Roving tabindex, Arrow keys plus Home/End | `TheArcSection.tsx:17-38`, `:91-112` | Good and consistent. |
| ExperienceHome rail | 5 buttons, `role="group"`, `aria-pressed` | Roving tabindex, ArrowLeft/Right/Home/End | `ExperienceHome.tsx:91-115`, `:278-315` | Good. Last card leaves an empty cell at 320px. |
| Mobile menu | Toggle plus links and CTAs | `aria-expanded`, `aria-controls`, panel uses `hidden`; links close the panel | `OffByOneHero.tsx:107-160` | No Escape key, no focus move into or back out of the panel. |
| Landing nav | Logo, 4 links, phone, primary CTA | Native links and buttons; visible focus ring | `OffByOneHero.tsx:63-116`, `:125-159` | Good, except no skip link and 768px overflow risk. |
| Judge panel buttons | 5 chapter jumps, 2 presets, callback, reset, export | Native buttons, `focus-visible` ring, chapter jumps have `aria-label` | `JudgePanel.tsx:15-16`, `:525-560`, `:590-640` | Good. 34px minimum height is below the 44px touch target. |
| Judge callback input | Label plus input | Label is associated with `htmlFor` and `id` | `JudgePanel.tsx:573-585` | `focus:outline-none` removes the focus ring. |
| Call controls | Pick up, hang up, input, mic, send, checkbox | Native buttons; mic has `aria-label`; input is labelled | `CallExperience.tsx:421-499` | `focus:outline-none` on the input; transcript updates are silent. |
| Call status and errors | Live regions | `role="status"` and `role="alert"` | `CallExperience.tsx:416`, `:503` | Notice text at `:509-512` has no live role. |

Focus indicator plumbing:

- Global `:focus-visible` ring: `globals.css:52-55`, 2px `#C85A32` with 2px
  offset. Contrast against `#111417` is 4.37:1, above the 3:1 non-text floor.
- Explicit `focus-visible:outline-*` utilities: 30 occurrences across the
  components, including `JudgePanel.tsx:16`, `OffByOneHero.tsx:65`, and
  `FaqAndFooterSection.tsx:94`.
- Regression: `focus:outline-none` at `CallExperience.tsx:466` and
  `JudgePanel.tsx:585` disables the global ring. Only the border color changes
  from `#262C33` to `#C85A32`, and the border is 1px. Remove
  `focus:outline-none` and add `focus-visible:outline-2
  focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]`.
- Sticky header: `OffByOneHero.tsx:61` is 4rem tall and fixed at the top.
  There is no `scroll-padding-top`, so keyboard focus on a lower control can
  scroll behind the header. Add `scroll-padding-top: 5rem` to `html` in
  `globals.css`.
- Skip link: absent. The first Tab on `/about` lands on the logo link
  (`OffByOneHero.tsx:63`). A skip link should target an `id` on `<main>`.
- Call transcript: `CallExperience.tsx:526-560` appends turns without
  `aria-live`, so a screen reader user does not hear Mira's reply. Add
  `aria-live="polite"` and `aria-relevant="additions"` to the transcript
  container or the `<ol>`.
- Judge polling: `JudgePanel.tsx` refreshes every 2 seconds. The numeric
  readouts are not live regions, which avoids constant interruption. Keep it
  that way. The notice at `:342-345` should be `role="status"` so action
  confirmations are announced.
- `aria-busy` is present on the Judge View reset and download buttons
  (`JudgeViewSection.tsx:232`, `:247`) but not on the Call send button
  (`CallExperience.tsx:477`). Add `aria-busy={sending}`.

## 5. Landmarks and heading order

| Route | `<main>` | Banner | Headings | Finding |
| --- | --- | --- | --- | --- |
| `/` (`SwitchboardLanding`) | one main, `id="main"` | `SwitchboardHeader` | one h1 in `SwitchboardHero` | Skip link present; one main and one h1. |
| `/call` (`CallStageView`) | one main | header outside main | one h1 per state section | Skip link present; transcript uses `role="log"`, `aria-live="polite"`, and `aria-relevant="additions"`. |
| `/ending` (`EndingDossierView`) | one main | header outside main | one h1, then h2 panels | Skip link present; branch group uses `aria-pressed`; notices use `role="status"`. |
| `/docs` (`SystemDocsView`) | one main, `tabIndex={-1}` | header outside main | one h1, section h2s, no skipped levels | Skip link present; the TwiML pre and tables are focusable with `tabIndex={0}`. |
| `/judge` (`JudgeDashboardPage`) | one main | header outside main | one h1, panel h2s | Skip link present; 5-call stepper, panels, privacy rail, and transcript `role="log"`. |
| `#call-pstn` (`PstnDialInModal`) | n/a | n/a | dialog heading | Portal dialog with focus trap, Escape close, body scroll lock, and mobile scrolling. |
| `/about` | 308 redirect to `/` | n/a | n/a | No page to audit. |

`ExperienceHome` and the old `JudgePanel` references later in this audit are historical evidence. The current `/` is `SwitchboardLanding`, the current `/call` is `CallStageView`, and the current dashboard is `JudgeDashboardPage`.

Findings:

- Historical: the original audit found no skip link on the older routes. The
  current pages carry skip links and one main per page.
- `/about` loses the banner landmark because `OffByOneHero` renders its
  `<header>` inside the hero `<section>`, which is inside `<main>`. The nav
  landmark still exists. Either move the header outside `<main>` or accept the
  missing banner.
- `JudgeViewSection` presents three panel titles as `<div>` elements at `:106`,
  `:153`, and `:199`, so its h2 has no h3 subsections for landmark navigation.
  Promote them to `<h3>`.
- Heading levels never skip on any route. `FaqAndFooterSection` uses h3 for
  footer columns after the FAQ h2, which is valid.
- Historical: the original audit found one main, one nav per navigation region,
  one `contentinfo` footer on the old `/about` page, and a labelled region in the
  old `JudgePanel`. The current pages carry skip links and one main each.

## 6. Motion audit

| Mechanism | Location | Reduced-motion handling |
| --- | --- | --- |
| Smooth page scroll | `globals.css:37` | `globals.css:119-120` and `:129` force `auto` |
| Global transitions and animations | `globals.css:123-130` | Duration 0.001ms, one iteration, `!important` |
| Logo landline pulse | `globals.css:85-97` | `globals.css:144-146` disables the animation |
| Logo hover translate | `globals.css:75-83` | `globals.css:137-142` removes the transforms |
| Ring toggle pulse | `OffByOneHero.tsx:241` | `motion-safe:animate-pulse` only runs when motion is allowed |
| Acoustic bars | `OffByOneHero.tsx:276` | `motion-reduce:transition-none`, plus the global override |
| Transcript auto-scroll | `CallExperience.tsx:223` | Uses `behavior: "auto"`, no smooth scroll |
| Chapter selection | Rails use color only | No motion dependency |
| Mascot Mechanism plate | `src/components/landing/switchboard/ProcessSection.tsx` | Still by default. User-initiated play with a visible pause control. `prefers-reduced-motion: reduce` and Save-Data keep the still. No autoplay. |
| Mascot ending colophon | `src/components/ending/EndingDossierView.tsx` | Still only, rendered with `motion="none"`. No video element mounts. |

Verdict: compliant. There is still no autoplaying video, parallax, or infinite
animation that ignores the preference. The mascot motion on the landing page is
user initiated and has a visible pause control. Reduced motion and Save-Data keep
the still. The ending colophon is a still and never mounts a video. Speech
synthesis is opt-in through the "Speak replies" checkbox
(`CallExperience.tsx:486-494`) and is cancelled on unmount (`:216-218`), which
satisfies the audio-control expectation for a voice experience.

Residual risk: third-party Twilio Voice SDK UI is not rendered by this repo and
is not covered by `globals.css`. Test it manually when credentials are present.

## 7. Responsive audit

| Viewport | Result | Risk |
| --- | --- | --- |
| 320 x 568 | Single column everywhere. Hero rail wraps to 2 columns, last card spans 2. | `ExperienceHome.tsx:280` has no `col-span` on the fifth card, leaving an empty grid cell. Judge panel `grid-cols-5` at `JudgePanel.tsx:525` fits but 34px targets are tight. |
| 768 x 1024 | Hero and Arc are single column (`lg` breakpoint is 1024). Header switches to desktop at `md` (768). | Header overflow risk: logo, 4 nav links, "Call by Phone", and "Open Line" share one non-wrapping flex row (`OffByOneHero.tsx:62-116`). Estimated content is wider than the 720px available, so the row can overflow between 768px and about 900px. Gate the center nav at `lg` or reduce gaps. |
| 1366 x 768 | Hero uses the 12-column grid (`OffByOneHero.tsx:172`). Image column is 6/12 with `aspect-[4/3]` (`:223`), plus the telemetry strip (`:258`). | Height risk: header 64px + image about 462px + telemetry about 110px + rail 54px is about 690px before padding, and about 755px with column padding. With browser chrome the 5-call rail falls below the fold. Nothing clips, and `min-h-[calc(100vh-4rem)]` lets the stage grow, so this is a fold-depth issue, not a break. Consider `aspect-[16/10]` at `lg` if the rail must stay visible. |
| 1440 x 900 | Same grid, max width 1360px, about 40px gutters. | Fits with roughly 140px of vertical headroom. No horizontal overflow. |

Additional responsive notes:

- `max-w-[1360px]` with `border-x` at a 1360px viewport is safe because
  `box-sizing: border-box` is global (`globals.css:30-34`).
- Long mono strings in `CallExperience` and `JudgePanel` are inside `min-w-0`
  or `truncate` containers, so no horizontal scroll was found by inspection.
- The hero headline at 320px uses `text-5xl` (48px) and wraps at spaces and
  hyphens. No overflow found.
- Judge panel stats use `grid-cols-2` at 320px (`JudgePanel.tsx:348`), which is
  readable but dense at 10px labels.

## 8. Prioritized remediation

P0 means a WCAG AA failure that ships today. P1 means a clear usability or
brand-consistency defect. P2 means polish or hardening.

| Priority | Finding | Exact location | Suggested change |
| --- | --- | --- | --- |
| P0 | `#55616D` normal text at 2.84 to 2.99:1 (9 sites) | `CallExperience.tsx:495`, `:466`; `ExperienceHome.tsx:305`, `:310`; `JudgePanel.tsx:585`, `:409`, `:514`, `:595`, `:634` | `text-[#55616D]` -> `text-[#7C8792]`; `placeholder:text-[#55616D]` -> `placeholder:text-[#7C8792]`. Use `#A6B0B9` where the copy must be read, not scanned. |
| P0 | White on `hover:bg-[#C85A32]` at 4.23:1 (5 sites) | `CallExperience.tsx:425`; `ExperienceHome.tsx:190`; `FaqAndFooterSection.tsx:159`; `JudgeViewSection.tsx:222`; `OffByOneHero.tsx:199` | Add `hover:bg-[#E8845E] hover:text-[#111417]` (6.95:1), or keep `#B24822` on hover and signal with `hover:border-[#E8845E]`. |
| P1 | `#C85A32` display text at 4.37:1 (7 sites) | `CallExperience.tsx:392`; `ExperienceHome.tsx:176`; `FaqAndFooterSection.tsx:48`; `HowItWorksSection.tsx:35`; `JudgeViewSection.tsx:92`; `OffByOneHero.tsx:186`; `TheArcSection.tsx:61` | `text-[#C85A32]` -> `text-[#E8845E]` (6.95:1). Reserve `#C85A32` for fills and borders. |
| P1 | Inputs remove the focus ring | `CallExperience.tsx:466`; `JudgePanel.tsx:585` | Remove `focus:outline-none`; add `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C85A32]`. Keep `focus:border-[#C85A32]`. |
| P1 | No skip link on any route | `src/app/layout.tsx:94`; `LandingPageShell.tsx:94`; `ExperienceHome.tsx:166`; `CallExperience.tsx:383` | Add a first-focus link to `#main-content` and `id="main-content"` on each `<main>`. Style with `sr-only focus:not-sr-only`. |
| P1 | Transcript replies are not announced | `CallExperience.tsx:526` | Add `aria-live="polite"` and `aria-relevant="additions"` to the transcript container. |
| P1 | Judge notice is not announced | `JudgePanel.tsx:342-345` | Add `role="status"` to the notice paragraph. |
| P1 | Header overflow at 768-900px | `OffByOneHero.tsx:62-116` | Change the center nav from `md:flex` to `lg:flex` and the mobile toggle from `md:hidden` to `lg:hidden`, or reduce `gap-8` to `gap-4` at `md`. |
| P1 | 18 off-token colors, 69 occurrences | See section 3 and the token table below | Map each value to the nearest token, or promote intentional surfaces to named tokens. |
| P2 | Mobile menu has no Escape handler or focus management | `OffByOneHero.tsx:107-160` | Close on Escape, return focus to the toggle, and move focus to the first link when opened. |
| P2 | Sticky header can cover focused controls | `globals.css:36-39`; `OffByOneHero.tsx:61` | Add `scroll-padding-top: 5rem` to `html`. |
| P2 | Judge buttons are 34px tall | `JudgePanel.tsx:16` | Raise `min-h-[34px]` to `min-h-[44px]` where the panel is used on touch devices. |
| P2 | Checkbox target is 12px | `CallExperience.tsx:487-492` | Use `h-4 w-4` and keep the wrapping label, or add padding to the label. |
| P2 | 9.5px and 10px text | `TheArcSection.tsx:129`, `:149`; `JudgePanel.tsx:322`, `:385`, `:421` | Set a 11px floor for meta labels and 12px for anything a judge must compare. |
| P2 | Outline button borders are 1.5:1 to 2.4:1 | `#2E363E` at `OffByOneHero.tsx:94`, `JudgePanel.tsx:16`; `#4A5560` at `JudgeViewSection.tsx:248` | Use `#7C8792` (5.05:1) for essential control boundaries, or accept the text label as the identifier and treat the hairline as decoration. |
| P2 | No banner landmark on `/about` | `OffByOneHero.tsx:61` inside `LandingPageShell.tsx:94` | Move the header above `<main>`, or document the missing banner as intentional. |
| P2 | Judge View column titles are divs | `JudgeViewSection.tsx:106`, `:153`, `:199` | Change to `<h3>` with the same classes. |
| P2 | Empty rail cell at 320px | `ExperienceHome.tsx:280` | Add `col-span-2 sm:col-span-1` to the fifth button, matching `OffByOneHero.tsx:337`. |
| P2 | Disabled text is nearly invisible | `CallExperience.tsx:425`, `:434` | `disabled:text-[#7C8792]` if readability matters; WCAG exempts inactive controls, so this is optional. |
| P2 | Send button lacks `aria-busy` | `CallExperience.tsx:477` | Add `aria-busy={sending}`. |
| P2 | `#9BA5AF` and `#D6D1C7` in the logo | `OffByOneLogo.tsx:45`, `:114`, `:79`, `:118` | Use `#A6B0B9` for the subtitle; add an `arch-grey` token for `#D6D1C7` or replace it with `#A6B0B9`. |

### 8.1 Off-token color map

| Raw color | Count | Nearest token | Note |
| --- | --- | --- | --- |
| `#14191E` | 9 | `#161B20` panel | Raised control surface |
| `#2E363E` | 8 | `#36404A` hairline-strong | Control border |
| `#B8C1CA` | 8 | `#A6B0B9` slate-light | Body copy; 8.39:1 either way |
| `#0E1114` | 6 | `#111417` obsidian | Footer and Judge dashboard base |
| `#1B2228` | 5 | `#161B20` panel | Hover and disabled surface |
| `#3C4650` | 5 | `#36404A` hairline-strong | Separator and underline |
| `#4A5560` | 5 | `#36404A` hairline-strong | Hover border |
| `#1E242A` | 4 | `#262C33` hairline | Inner divider |
| `#C8D1D9` | 4 | `#A6B0B9` slate-light | Footer link and code text |
| `#D6D1C7` | 3 | new `arch-grey` token | Brand kit arch grey |
| `#0B0E11` | 2 | `#111417` obsidian | Image mat |
| `#151A1F` | 2 | `#161B20` panel | Rail hover |
| `#251411` | 2 | `#161B20` panel, or a new danger surface | Error background |
| `#9BA5AF` | 2 | `#A6B0B9` slate-light | Logo subtitle |
| `#0D1013` | 1 | `#111417` obsidian | Event sample box |
| `#12171B` | 1 | `#13171B` elevated | Notice background |
| `#1B1310` | 1 | `#161B20` panel, or a new danger surface | Ending background |
| `#1C2228` | 1 | `#161B20` panel | Muted gate badge |

The 14 declared tokens are `#111417`, `#13171B`, `#161B20`, `#EFECE6`,
`#FFFFFF`, `#55616D`, `#7C8792`, `#A6B0B9`, `#C85A32`, `#E8845E`, `#B24822`,
`#262C33`, `#36404A`, and `#191E23`. `#191E23` is declared but unused in TSX.
The brand kit still disagrees with the app on `#9BA5AF` versus `#A6B0B9`,
`#191E23`, and a 4px versus 3px control radius, so the kit is not a safe
starting point for a palette change.

## 9. Manual keyboard test script for a judge

Run with the mouse unplugged or untouched. Use Chrome or Edge. Optional screen
reader: NVDA on Windows.

| Step | Action | Expected | Current status |
| --- | --- | --- | --- |
| 1 | Open `/about`. Press Tab once. | A skip link appears and focus moves to main content. | FAIL: no skip link; focus lands on the logo. |
| 2 | Press Tab through the header. | Logo, 4 nav links, "Call by Phone", "Open Line" each show a visible 2px terracotta ring. | PASS. |
| 3 | Narrow to 375px. Reload. Press Tab to "Menu", press Enter. | Panel opens, `aria-expanded="true"`, focus can Tab into the panel. | PASS for open and Tab; FAIL for Escape (step 4). |
| 4 | Press Escape while the menu is open. | Menu closes and focus returns to the "Menu" button. | FAIL: no handler. |
| 5 | Tab to the 5-call rail. Press ArrowRight, ArrowLeft, Home, End. | Selection and focus move with the arrow keys; only one rail button is in the tab order. | PASS. |
| 6 | Press Enter on the active chapter rail button, then Tab to "Answer Call 01" and press Enter. | Route changes to `/call?chapter=1`. | PASS. |
| 7 | On `/call`, Tab through the header and left column. | Focus order: logo, Experience, Pick Up, Hang Up, console input, dictate, Send, checkbox. | PASS. |
| 8 | Confirm the input focus indicator. | A clearly visible ring, not only a 1px border color change. | FAIL: `focus:outline-none` at `CallExperience.tsx:466`. |
| 9 | Type "My name is Sam" and press Enter. | Caller line and Mira reply appear; a screen reader announces the reply. | Visual PASS; announcement FAIL. |
| 10 | Tab to the mic button without activating. | Name "Dictate a line" and role "button" are announced. | PASS (`CallExperience.tsx:471`). |
| 11 | Tab to "Speak replies" and press Space. | Checkbox toggles; the label is announced. | PASS for state; target is 12px. |
| 12 | Press Shift+Tab repeatedly from the Send button to the logo. | Reverse order matches forward order; focus never disappears. | PASS. |
| 13 | Open `/judge`. Tab to the 5-call stepper. | The stepper is read-only; ArrowLeft/ArrowRight/Home/End move focus, and the active step exposes `aria-current="step"`. | PASS. |
| 14 | Activate chapter 05, then Tab through call 5 presets and Callback. | Buttons respond to Enter and Space; the pin label is announced. | PASS. |
| 15 | Confirm focus on the pin input. | Visible focus ring, not only a border change. | FAIL: `focus:outline-none` at `JudgePanel.tsx:585`. |
| 16 | Activate "Reset Memory" and "Export Transcript". | A status message is announced. | Visual PASS; notice is not live (`JudgePanel.tsx:342`). |
| 17 | Confirm the disabled "Simulate WS Drop" button is skipped. | Tab does not stop on a disabled control. | PASS. |
| 18 | At 200% zoom, repeat steps 5 and 7. | Rail and form remain usable; no horizontal scrolling. | PASS by inspection; confirm in browser. |
| 19 | Enable "Reduce motion" in the OS. Reload `/about`. Hover the logo and toggle the ring. | No pulse, no translate, no smooth scroll. | PASS (`globals.css:118-147`). |
| 20 | In NVDA, open the landmarks list on each route. | One main, nav landmarks, footer on `/about`, one h1 per page. | PASS except the missing banner on `/about`. |

## 10. Raw script output

`node scripts/check-contrast.mjs` (exit code 1):

```text
Off by One contrast audit (WCAG 2.1)
Scanned 17 files, 285 text color pairs, 151 border tokens.

FAIL: 14 normal-text pair(s) below 4.5:1
FILE                              LINE  FG        BG        RATIO  REQ   STATE  SIZE
---------------------------------------------------------------------------------------------
src/components/CallExperience.tsx 495   #55616D   #13171B   2.84   4.5   base   10px
src/components/CallExperience.tsx 466   #55616D   #111417   2.92   4.5   base   14px
src/components/ExperienceHome.tsx 305   #55616D   #111417   2.92   4.5   base   12px
src/components/ExperienceHome.tsx 310   #55616D   #111417   2.92   4.5   base   10px
src/components/JudgePanel.tsx     585   #55616D   #111417   2.92   4.5   base   11px
src/components/JudgePanel.tsx     409   #55616D   #0E1114   2.99   4.5   base   10px
src/components/JudgePanel.tsx     514   #55616D   #0E1114   2.99   4.5   base   10px
src/components/JudgePanel.tsx     595   #55616D   #0E1114   2.99   4.5   base   10px
src/components/JudgePanel.tsx     634   #55616D   #0E1114   2.99   4.5   base   10px
src/components/CallExperience.tsx 425   #FFFFFF   #C85A32   4.23   4.5   hover  12px
src/components/ExperienceHome.tsx 190   #FFFFFF   #C85A32   4.23   4.5   hover  14px
src/components/FaqAndFooterSection.tsx159   #FFFFFF   #C85A32   4.23   4.5   hover  12px
src/components/JudgeViewSection.tsx222   #FFFFFF   #C85A32   4.23   4.5   hover  14px
src/components/OffByOneHero.tsx   199   #FFFFFF   #C85A32   4.23   4.5   hover  14px

ADVISORY: 7 large-text pair(s) below 4.5:1 but at or above the 3:1 large-text floor
FILE                              LINE  FG        BG        RATIO  REQ   STATE  SIZE
---------------------------------------------------------------------------------------------
src/components/CallExperience.tsx 392   #C85A32   #111417   4.37   3     base   60px
src/components/ExperienceHome.tsx 176   #C85A32   #111417   4.37   3     base   66px
src/components/FaqAndFooterSection.tsx48    #C85A32   #111417   4.37   3     base   58px
src/components/HowItWorksSection.tsx35    #C85A32   #111417   4.37   3     base   58px
src/components/JudgeViewSection.tsx92    #C85A32   #111417   4.37   3     base   58px
src/components/OffByOneHero.tsx   186   #C85A32   #111417   4.37   3     base   66px
src/components/TheArcSection.tsx  61    #C85A32   #111417   4.37   3     base   58px

UNKNOWN: 4 pair(s) with no inferable parent background
  src/components/JudgePanel.tsx:52 #E8845E on unknown
  src/components/JudgePanel.tsx:54 #E8845E on unknown
  src/components/JudgePanel.tsx:56 #A6B0B9 on unknown
  src/components/JudgePanel.tsx:58 #7C8792 on unknown

Skipped: 14 (2 disabled controls, 12 decorative/aria-hidden).

FAILED: 14 pair(s) need a darker surface or a lighter text token.
```

`node scripts/check-tokens.mjs` (exit code 1):

```text
Off by One design-token audit
Token sources: tailwind.config.ts, src/app/globals.css
Defined tokens: 14
Scanned 16 files, 648 hex occurrences, 31 distinct values.

Off-token colors: 18 distinct values, 69 occurrences.
HEX       COUNT  EXAMPLES
------------------------------------------------------------------------------------
#14191E   9      src/components/JudgePanel.tsx:16, src/components/JudgeViewSection.tsx:129, src/components/JudgeViewSection.tsx:132
#2E363E   8      src/components/CallExperience.tsx:434, src/components/ExperienceHome.tsx:198, src/components/ExperienceHome.tsx:218
#B8C1CA   8      src/components/CallExperience.tsx:395, src/components/CallExperience.tsx:552, src/components/CallExperience.tsx:573
#0E1114   6      src/components/FaqAndFooterSection.tsx:86, src/components/FaqAndFooterSection.tsx:90, src/components/FaqAndFooterSection.tsx:107
#1B2228   5      src/components/CallExperience.tsx:425, src/components/CallExperience.tsx:434, src/components/ExperienceHome.tsx:198
#3C4650   5      src/components/ExperienceHome.tsx:254, src/components/ExperienceHome.tsx:259, src/components/ExperienceHome.tsx:328
#4A5560   5      src/components/JudgeViewSection.tsx:248, src/components/OffByOneHero.tsx:94, src/components/OffByOneHero.tsx:112
#1E242A   4      src/components/JudgePanel.tsx:392, src/components/JudgePanel.tsx:428, src/components/JudgePanel.tsx:435
#C8D1D9   4      src/components/FaqAndFooterSection.tsx:116, src/components/FaqAndFooterSection.tsx:135, src/components/JudgeViewSection.tsx:164
#D6D1C7   3      src/components/OffByOneLogo.test.tsx:71, src/components/OffByOneLogo.tsx:79, src/components/OffByOneLogo.tsx:118
#0B0E11   2      src/components/ExperienceHome.tsx:211, src/components/OffByOneHero.tsx:223
#151A1F   2      src/components/ExperienceHome.tsx:298, src/components/OffByOneHero.tsx:341
#251411   2      src/components/CallExperience.tsx:504, src/components/JudgePanel.tsx:337
#9BA5AF   2      src/components/OffByOneLogo.tsx:45, src/components/OffByOneLogo.tsx:114
#0D1013   1      src/components/JudgeViewSection.tsx:181
#12171B   1      src/components/JudgePanel.tsx:343
#1B1310   1      src/components/CallExperience.tsx:563
#1C2228   1      src/components/JudgeViewSection.tsx:171

On-token usage (top 10):
HEX       COUNT  EXAMPLES
------------------------------------------------------------------------------------
#EFECE6   122    src/app/layout.tsx:95, src/components/CallExperience.tsx:363, src/components/CallExperience.tsx:375
#262C33   114    src/components/CallExperience.tsx:364, src/components/CallExperience.tsx:383, src/components/CallExperience.tsx:385
#C85A32   96     src/components/CallExperience.tsx:368, src/components/CallExperience.tsx:386, src/components/CallExperience.tsx:392
#A6B0B9   63     src/components/CallExperience.tsx:375, src/components/CallExperience.tsx:386, src/components/CallExperience.tsx:401
#111417   53     src/app/layout.tsx:40, src/app/layout.tsx:95, src/components/CallExperience.tsx:363
#7C8792   45     src/components/CallExperience.tsx:411, src/components/CallExperience.tsx:440, src/components/CallExperience.tsx:450
#55616D   21     src/components/CallExperience.tsx:425, src/components/CallExperience.tsx:434, src/components/CallExperience.tsx:466
#E8845E   21     src/components/CallExperience.tsx:504, src/components/CallExperience.tsx:543, src/components/CallExperience.tsx:564
#13171B   15     src/components/CallExperience.tsx:401, src/components/CallExperience.tsx:405, src/components/CallExperience.tsx:447
#161B20   11     src/components/ExperienceHome.tsx:158, src/components/ExperienceHome.tsx:198, src/components/ExperienceHome.tsx:297

FAILED: 18 off-token color(s). Add them to tailwind.config.ts or replace them with an existing token.
```

## 11. Caveats

- The scan is a heuristic. Backgrounds are inferred from JSX indentation and
  attribute lines. It cannot resolve colors returned by helper functions or
  applied through CSS variables at runtime. Four such pairs are listed as
  unknown in section 3.5.
- Hover states are checked only when `hover:bg-*` and a resting text color share
  a line. Focus, active, and visited states are not simulated.
- No browser rendering or axe-core run was performed in this wave. Responsive
  observations are based on component classes and width arithmetic; confirm the
  768px header and the 1366x768 hero fold in a real browser.
- Other workers were editing components during this audit. Line numbers are a
  snapshot from the run in section 10. Re-run both scripts after any component
  change; the numbers will move.
- Tokens were not changed in this wave. The fixes in section 8 belong to the
  next wave.

## 12. Post-fix verification

Applied: 2026-12-12. Fix wave: contrast, keyboard and screen reader behavior,
responsive header, callback mode, and token consolidation.

### 12.1 PASS table

| Check | Before | After | Result |
| --- | --- | --- | --- |
| `node scripts/check-contrast.mjs` | 14 normal-text failures, 285 pairs | 0 normal-text failures, 270 pairs | PASS (exit 0) |
| Large-text advisories | 7 at 4.37:1 (58px to 66px) | 7 at 4.37:1 (58px to 66px) | PASS by design, large text uses 3:1 |
| `node scripts/check-tokens.mjs` | 18 off-token values, 69 occurrences | 0 off-token values, 15 distinct values | PASS (exit 0) |
| `npm run typecheck` | not run in the audit | `tsc --noEmit` clean | PASS (exit 0) |
| `npm test` | not run in the audit | 11 files, 128 tests | PASS (exit 0) |
| `npm run build` | not run in the audit | 7 static pages, compiled and type checked | PASS (exit 0) |

### 12.2 What changed

- Normal text: `#55616D` was replaced with `#7C8792` in `CallExperience`,
  `ExperienceHome`, and `JudgePanel`, including both placeholders. The five
  solid CTAs now rest on `#B24822` with white text and hover to `#E8845E` with
  `#111417` text.
- Large text: the seven `#C85A32` display headings stay. All are 58px to 66px
  normal weight, so they are large text and clear the 3:1 floor. This exception
  is recorded in `docs/TOKENS.md` section 4.
- Skip link: added as the first focusable element on `/`, `/about`, and
  `/call`; each `<main>` now carries `id="main-content"`.
- Input focus: `focus:outline-none` was removed from both text inputs and
  replaced with a 2px `#E8845E` `focus-visible` ring.
- Announcements: the call transcript is `role="log"` with
  `aria-live="polite"` and `aria-relevant="additions"`. The Judge event stream
  is also `role="log"`. Judge action notices are `role="status"` with
  `aria-live="polite"`.
- Header: the desktop navigation now switches at `lg` in the `/about` hero.
  The mobile menu and toggle stay below `lg`, so 768px to 900px no longer
  overflows there. The shorter `/` header keeps its `md` navigation because it
  fits at 768px.
- Callback: `POST /api/judge/callback` now sends `x-judge-mode: "1"` with the
  optional PIN header, so the 60-second judge limit applies. The 501
  simulation path and the disabled "Simulate WS Drop" control are unchanged.
- Tokens: the near-black ramp and the remaining off-token values now have
  names in `tailwind.config.ts` and `globals.css`. See `docs/TOKENS.md`.
- Checker: `scripts/check-tokens.mjs` now reads named declarations only. The
  contrast checker now evaluates an explicit `hover:text-*` token against the
  hover surface instead of testing the resting text color against it. This
  keeps the hover check honest for light hover surfaces.

### 12.3 Final script output

`node scripts/check-contrast.mjs` (exit code 0):

```text
Off by One contrast audit (WCAG 2.1)
Scanned 17 files, 270 text color pairs, 138 border tokens.

No normal-text contrast failures.
ADVISORY: 7 large-text pair(s) below 4.5:1 but at or above the 3:1 large-text floor
FILE                              LINE  FG        BG        RATIO  REQ   STATE  SIZE
---------------------------------------------------------------------------------------------
src/components/CallExperience.tsx 401   #C85A32   #111417   4.37   3     base   60px
src/components/ExperienceHome.tsx 185   #C85A32   #111417   4.37   3     base   66px
src/components/FaqAndFooterSection.tsx48    #C85A32   #111417   4.37   3     base   58px
src/components/HowItWorksSection.tsx35    #C85A32   #111417   4.37   3     base   58px
src/components/JudgeViewSection.tsx92    #C85A32   #111417   4.37   3     base   58px
src/components/OffByOneHero.tsx   186   #C85A32   #111417   4.37   3     base   66px
src/components/TheArcSection.tsx  61    #C85A32   #111417   4.37   3     base   58px

UNKNOWN: 4 pair(s) with no inferable parent background
  src/components/JudgePanel.tsx:52 #E8845E on unknown
  src/components/JudgePanel.tsx:54 #E8845E on unknown
  src/components/JudgePanel.tsx:56 #A6B0B9 on unknown
  src/components/JudgePanel.tsx:58 #7C8792 on unknown

Skipped: 14 (2 disabled controls, 12 decorative/aria-hidden).

PASS: every normal-text foreground clears 4.5:1 on its inferred background.
```

`node scripts/check-tokens.mjs` (exit code 0):

```text
Off by One design-token audit
Token sources: tailwind.config.ts, src/app/globals.css
Defined tokens: 32
Scanned 16 files, 575 hex occurrences, 15 distinct values.

PASS: every raw hex color is a declared token.
```

`npm run typecheck` (exit code 0):

```text
> off-by-one@0.1.0 typecheck
> tsc --noEmit
```

`npm test` (exit code 0):

```text
Test Files  11 passed (11)
     Tests  128 passed (128)
  Duration  2.83s
```

`npm run build` (exit code 0):

```text
Compiled successfully in 3.1s
Linting and checking validity of types ...
Generating static pages (7/7)
```

### 12.4 Remaining notes

- The 4 unknown contrast pairs are still `gateTone()` return values. They are
  applied inside `bg-obo-surface-1`; `#E8845E`, `#A6B0B9`, and `#7C8792` all
  clear 4.5:1 there (7.1, 8.6, and 5.17). The heuristic gap remains documented.
- `#2E363E` and `#4A5560` remain below 3:1 as decorative control boundaries.
  Their controls carry readable text labels. Promote the boundary to `#7C8792`
  if a future control has no text label.
- The mobile menu still does not close on Escape. It was not required by this
  wave, and the 320px and 768px open and tab behavior is verified by class
  inspection and keyboard order.
- No component outside this wave's file list was modified. `OffByOneLogo.tsx`,
  `src/lib`, `src/server`, and the other pages are untouched.

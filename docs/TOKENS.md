# Off by One design tokens

Snapshot: 2026-12-12. Scope: `tailwind.config.ts`, `src/app/globals.css`, and
the component palette in `src/components`.

This document is the source of truth for the named palette. The token audit
(`node scripts/check-tokens.mjs`) reads the named declarations in
`tailwind.config.ts` (`"name": "#hex"`) and `src/app/globals.css`
(`--obo-name: #hex`). A raw hex becomes a token only when it has a name in one
of those files; an undeclared value in a component still fails the check.

## 1. The rule for new code

- Use a named token class, never a raw hex utility. Write `bg-obo-surface-4`,
  `text-obo-text-muted`, `border-obo-hairline-control`.
- If a genuinely new value is required, add it to `tailwind.config.ts` **and**
  `src/app/globals.css` with a semantic name, then add the same value to
  `scripts/check-contrast.mjs` if it is used as text or a background. Document
  it in the table below in the same change.
- Raw hex remains only inside the logo SVG component, inline SVG/diagram assets,
  and existing legacy utilities that have not been migrated yet. Those values
  are declared below so the audit can account for them.
- Do not add a value to an allowlist without giving it a name. The audit is
  intentionally name-driven.

## 2. Near-black surface ramp

The ramp is intentional. It moves from the deepest image mat to the lightest
raised control surface, and the same values are used in `tailwind.config.ts`
and `src/app/globals.css`.

| Token | Hex | Role | Primary usage |
| --- | --- | --- | --- |
| `obo-surface-deep` | `#0B0E11` | Deepest mat | Hero image frame background |
| `obo-surface-0` | `#0D1013` | Inset readout | Judge event sample box |
| `obo-surface-1` | `#0E1114` | Footer / judge base | Footer, Judge panel background |
| `obo-surface-2` | `#111417` | Page base | Page and section background (alias of `obo-obsidian`) |
| `obo-surface-3` | `#13171B` | Elevated strip | Telemetry strips, panels (alias of `obo-elevated`) |
| `obo-surface-4` | `#14191E` | Raised control | Judge buttons, readout cells, ending cards |
| `obo-surface-5` | `#151A1F` | Rail hover | Chapter rail hover |
| `obo-surface-6` | `#161B20` | Panel | Selected rail cell, panel surface (alias of `obo-panel`) |
| `obo-surface-7` | `#1B2228` | Hover / disabled | Secondary hover, disabled control fill |
| `obo-surface-8` | `#1C2228` | Muted badge | Muted gate badge in the Judge View |
| `obo-surface-raised` | `#191E23` | Raised legacy surface | Declared, kept for compatibility |
| `obo-surface-notice` | `#12171B` | Notice strip | Judge notice background |
| `obo-surface-danger` | `#251411` | Error surface | Call and Judge error background |
| `obo-surface-ending` | `#1B1310` | Ending surface | Transcript ending card |

Legacy base aliases kept for compatibility: `obo-obsidian` (`#111417`),
`obo-elevated` (`#13171B`), `obo-panel` (`#161B20`), `obo-obsidian-surface`
(`#191E23`).

## 3. Text ramp

| Token | Hex | Role | Contrast note |
| --- | --- | --- | --- |
| `obo-paper` | `#EFECE6` | Primary text | 15.67:1 on `#111417` |
| `obo-white` | `#FFFFFF` | Solid CTA text | 18.48:1 on `#111417` |
| `obo-slate-light` | `#A6B0B9` | Secondary text | 8.39:1 on `#111417` |
| `obo-text-soft` | `#B8C1CA` | Body copy | 10.14:1 on `#111417` |
| `obo-text-link` | `#C8D1D9` | Footer and code links | 12.10:1 on `#0E1114` |
| `obo-slate-muted` / `obo-text-muted` | `#7C8792` | Muted meta text | 4.74:1 to 5.17:1 on the dark ramp |
| `obo-slate` | `#55616D` | Legacy non-text value | 2.74:1 to 2.92:1 on dark; **never use as text** |
| `obo-logo-subtitle` | `#9BA5AF` | Logo subtitle | Logo SVG only; declared for the audit |
| `obo-arch-grey` | `#D6D1C7` | Brand arch grey | Logo SVG only; declared for the audit |

`#55616D` remains declared because the logo and a few legacy utility surfaces
still carry it. It must not be used for normal text on any dark surface.

## 4. Brand accents

| Token | Hex | Role | Usage |
| --- | --- | --- | --- |
| `obo-terracotta-aa` | `#B24822` | Resting solid CTA fill | Solid CTA background; white text clears 5.46:1 |
| `obo-terracotta` | `#C85A32` | Brand fill, border, active indicator, large display accent | Active rail bar, focus ring, large headings |
| `obo-terracotta-soft` | `#E8845E` | Soft accent and hover surface | Small accent text, CTA hover fill, input focus ring |

Large-text exception: `text-[#C85A32]` is still used for seven display
headings in `CallExperience`, `ExperienceHome`, `FaqAndFooterSection`,
`HowItWorksSection`, `JudgeViewSection`, `OffByOneHero`, and `TheArcSection`.
Those headings render at 58px, 60px, or 66px with normal weight, so they are
large text under WCAG 2.1 and may use the 3:1 floor. `#C85A32` on `#111417`
measures 4.37:1, which clears 3:1. Do not reuse this value for body or meta
text; use `obo-terracotta-soft` (`#E8845E`, 6.95:1) instead. No listed heading
is below 24px normal or 18.66px bold.

## 5. Hairlines and control boundaries

| Token | Hex | Role | Usage |
| --- | --- | --- | --- |
| `obo-hairline-soft` | `#1E242A` | Inner divider | Gate list and event row dividers |
| `obo-hairline` | `#262C33` | Default hairline | Panels, cards, table rules |
| `obo-hairline-control` | `#2E363E` | Control boundary | Secondary buttons and image tags |
| `obo-hairline-strong` | `#36404A` | Strong boundary | Diagram frames and secondary buttons |
| `obo-hairline-separator` | `#3C4650` | Separator / underline | Footer link underline, decorative separators |
| `obo-hairline-hover` | `#4A5560` | Hover boundary | Secondary button hover border |

`#2E363E` and `#4A5560` are below 3:1 against the dark ramp. They are used as
decorative boundaries where the text label identifies the control. Use
`#7C8792` when a boundary alone must carry the control.

## 6. Intentional values kept for the logo

`OffByOneLogo.tsx` is out of scope for this wave. Its internal SVG colors are
declared so the audit stays honest without editing the component or its tests:

- `#D6D1C7` (`obo-arch-grey`) appears in the light badge and card.
- `#9BA5AF` (`obo-logo-subtitle`) appears in the compact subtitle.
- `#111417`, `#262C33`, `#C85A32`, `#EFECE6` are already core tokens.

## 7. Off-token value map

These 18 values were the only off-token colors in the pre-fix audit. Each one
now has a name; no value was added to an allowlist without a name.

| Raw | Token |
| --- | --- |
| `#0B0E11` | `obo-surface-deep` |
| `#0D1013` | `obo-surface-0` |
| `#0E1114` | `obo-surface-1` |
| `#12171B` | `obo-surface-notice` |
| `#14191E` | `obo-surface-4` |
| `#151A1F` | `obo-surface-5` |
| `#1B1310` | `obo-surface-ending` |
| `#1B2228` | `obo-surface-7` |
| `#1C2228` | `obo-surface-8` |
| `#251411` | `obo-surface-danger` |
| `#1E242A` | `obo-hairline-soft` |
| `#2E363E` | `obo-hairline-control` |
| `#3C4650` | `obo-hairline-separator` |
| `#4A5560` | `obo-hairline-hover` |
| `#B8C1CA` | `obo-text-soft` |
| `#C8D1D9` | `obo-text-link` |
| `#D6D1C7` | `obo-arch-grey` |
| `#9BA5AF` | `obo-logo-subtitle` |

## 8. Verification

```text
$ node scripts/check-tokens.mjs
Off by One design-token audit
Token sources: tailwind.config.ts, src/app/globals.css
Defined tokens: 32
Scanned 16 files, 575 hex occurrences, 15 distinct values.

PASS: every raw hex color is a declared token.
```

`node scripts/check-contrast.mjs` also exits 0. Its seven remaining advisories
are the large `#C85A32` headings described in section 4, all at or above the
3:1 large-text floor.

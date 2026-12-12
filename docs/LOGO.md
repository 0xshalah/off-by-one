# Off by One logo

Source of truth: `src/components/OffByOneLogo.tsx`. Geometry constants are
shared by every variant, so the mark never drifts between surfaces.

## Import

```tsx
// Named import, preferred inside the app.
import { OffByOneLogo } from "@/components/OffByOneLogo";

// Default import, same component.
import OffByOneLogo from "@/components/OffByOneLogo";
```

## Variants

| Variant | Shape | Default size | Subtitle | Use it for |
|---|---|---|---|---|
| `icon` | Square mark, no plate | 32 | No | Tight inline marks, nav links, places where the background is already controlled |
| `compact` | Mark plus wordmark | 32 | Hidden by default | Navbar and footer wordmark where horizontal room is limited |
| `horizontal` | Mark plus wordmark, row | 32 | Visible by default | Standard brand row, section headers, email signatures |
| `stacked` | Mark above wordmark | 32 | Visible by default | Centered splash areas, title slides, narrow columns |
| `badge` | Square plated app icon | 32 | No | Favicons, app icons, avatars, social profiles, any surface that needs its own field |
| `card` | Wide plated nameplate, 3:1 | 32 base unit | Visible by default | Open Graph cards, press kits, deck covers, footer signature blocks |

All variants accept `theme`, `size`, `ringing`, `interactive`, `className`,
`showSubtitle`, and `ariaLabel`. Every variant renders `role="img"` with an
accessible default label. `ariaLabel` overrides that label.

## Size behavior

For `icon`, `compact`, `horizontal`, and `stacked`, `size` is the square mark
size in pixels. Text scales from it.

For `badge`, `size` is the square plate size in pixels. The internal mark is
always 0.72 of the plate, with a 4px stroke and a 6px corner radius in the
320 x 320 viewBox.

For `card`, `size` is a base unit: width = 6 x size, height = 2 x size. The
3:1 ratio never changes. `size={160}` renders the native 960 x 320 nameplate.
Always scale the whole card, never just its text.

## Minimum sizes

| Variant | Minimum | Recommended |
|---|---|---|
| `icon` | 16px | 24px and up |
| `compact` | 24px | 30px, the navbar default |
| `horizontal` | 28px | 32px |
| `stacked` | 32px | 48px |
| `badge` | 16px | 32px and up |
| `card` | 480 x 160 (size 80) | 960 x 320 (size 160) |

`card` at the shared default `size={32}` is a 192 x 64 thumbnail. It still
renders correctly, but its 18px subtitle becomes 3.6px, so do not use it as a
readable nameplate below size 80. Increase `size`, do not patch font sizes.

## Clearspace

- `icon`, `compact`, `horizontal`, `stacked`: keep at least half the mark size
  clear on every side.
- `badge`: keep at least one quarter of the plate width clear on every side.
- `card`: keep at least one quarter of the card height clear on every side.

Do not place the bare mark on a busy photograph, a mid-tone gradient, or a
surface that clashes with the ink. Use `badge` or `card` there: the plate is
the protection, not decoration.

## Themes

Theme names describe the background the logo is built for, not the ink color.
`dark` means "for a dark surface", so the ink is paper. `light` means "for a
light surface", so the ink is obsidian. `white` means "white ink", built for
photography and dark imagery.

| Theme | Built for | `badge` plate / ink | `card` plate / ink |
|---|---|---|---|
| `dark` | Obsidian surfaces | `#111417` plate, `#EFECE6` mark | `#111417` plate, `#EFECE6` mark |
| `light` | Paper surfaces | `#EFECE6` plate, `#111417` mark | `#EFECE6` plate, `#111417` mark |
| `mono` | Single-color print or stamps | Transparent plate, ink only | Transparent plate, ink only |
| `white` | Photography, video, dark imagery | `#111417` plate, white mark | `#111417` plate, white mark |

`white` on `badge` and `card` is deliberately white-on-obsidian, not white on
transparent. A transparent white mark disappears the moment the asset lands on
a paper, grey, or light UI surface, so the plate is kept even in `white`. The
badge drops the terracotta dot in `mono` and `white`; the card keeps its
terracotta strip and signal dot in `white` and goes fully ink-only in `mono`.

## Badge, icon, or card?

- Use `icon` when the page already owns the background and the mark must sit
  tight against text or a nav rail.
- Use `badge` when the mark travels to a surface you do not control, or when it
  must read as an app icon: favicon, PWA icon, avatar, social profile. The plate
  and terracotta dot are the brand cue at small sizes.
- Use `card` when the brand needs a full nameplate with the promise line:
  Open Graph image, press kit, deck cover, closing footer. Never use `card` as
  a navbar logo.

## Examples

```tsx
// Navbar
<OffByOneLogo variant="compact" theme="dark" size={30} />

// Inline mark without a plate
<OffByOneLogo variant="icon" theme="dark" size={24} />

// Standard brand row
<OffByOneLogo variant="horizontal" theme="light" size={36} />

// Centered splash
<OffByOneLogo variant="stacked" theme="dark" size={56} />

// App icon, favicon source, or avatar
<OffByOneLogo variant="badge" theme="dark" size={64} />

// Open Graph or press nameplate at native size
<OffByOneLogo variant="card" theme="dark" size={160} />

// Callback ringing: pulse the terracotta dot
<OffByOneLogo variant="compact" theme="dark" size={30} ringing />

// Custom accessible name
<OffByOneLogo
  variant="badge"
  theme="dark"
  size={64}
  ariaLabel="Off by One app icon"
/>
```

## Rules

- No capsules: never use `rounded-full` on the logo or its plate. The badge
  plate uses the 6px radius from the brand kit, the card uses 4px, and smaller
  lockups stay square.
- Do not recolor the mark, retrace the arcs, or import the SVG files separately.
  Every variant draws the same `LEFT_ARC_PATH` and `RIGHT_ARC_PATH` constants.
- Do not add filters, shadows, outlines, or gradients.
- `interactive` adds the +-1 hover offset; `ringing` pulses the signal dot.
  Both honor `prefers-reduced-motion` through `globals.css`.
- Keep the plate background flat. In color themes the card strip is `#C85A32`
  and stays on the left edge; `mono` renders the strip in ink.

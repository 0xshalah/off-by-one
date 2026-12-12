# Bundled fonts

These WOFF2 files are checked in so the app never contacts Google Fonts at
build time or at runtime. `src/app/layout.tsx` loads them through
`next/font/local` and exposes the same CSS variables as before:

| Variable         | Family             | Weights              |
| ---------------- | ------------------ | -------------------- |
| `--font-serif`   | Instrument Serif   | 400 normal + italic  |
| `--font-display` | Plus Jakarta Sans  | 400, 500, 600, 700   |
| `--font-mono`    | JetBrains Mono     | 400, 500, 600        |

## Files

| File                                  | Bytes |
| ------------------------------------- | ----- |
| `instrument-serif-400-normal.woff2`   | 21032 |
| `instrument-serif-400-italic.woff2`   | 22128 |
| `plus-jakarta-sans-400-normal.woff2`  | 27348 |
| `plus-jakarta-sans-500-normal.woff2`  | 27348 |
| `plus-jakarta-sans-600-normal.woff2`  | 27348 |
| `plus-jakarta-sans-700-normal.woff2`  | 27348 |
| `jetbrains-mono-400-normal.woff2`     | 31432 |
| `jetbrains-mono-500-normal.woff2`     | 31432 |
| `jetbrains-mono-600-normal.woff2`     | 31432 |

All files are the `latin` subset served by the Google Fonts CSS2 API. Google
returns the same variable-font file for each static weight of Plus Jakarta
Sans and JetBrains Mono, so those files are byte-identical within a family.
Listing one entry per weight in `layout.tsx` keeps the `@font-face` weight
matching explicit, and Next resolves the `wght` axis from the file.

## Sources

The files were fetched from the URLs in this CSS2 response, requested with a
modern Chrome User-Agent so the API returns WOFF2:

```
https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap
```

Files resolve from `https://fonts.gstatic.com/s/...`. See `docs/FONTS.md` for
the regeneration procedure.

## License

All three families are licensed under the SIL Open Font License 1.1. The
verbatim license texts live in `licenses/`:

- `licenses/instrument-serif-OFL.txt`
- `licenses/plus-jakarta-sans-OFL.txt`
- `licenses/jetbrains-mono-OFL.txt`

They were downloaded from the `google/fonts` repository:

- `https://raw.githubusercontent.com/google/fonts/main/ofl/instrumentserif/OFL.txt`
- `https://raw.githubusercontent.com/google/fonts/main/ofl/plusjakartasans/OFL.txt`
- `https://raw.githubusercontent.com/google/fonts/main/ofl/jetbrainsmono/OFL.txt`

OFL 1.1 permits bundling and redistribution with software, including
commercial projects, provided the license text ships with the font files and
the fonts are not sold on their own. Reserved font names, if any, must not be
used for modified versions.

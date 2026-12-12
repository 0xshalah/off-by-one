# Fonts

## Why local fonts

`src/app/layout.tsx` used `next/font/google`, which downloads font files from
Google at build time. That made an offline build or demo fail, and it meant the
"bundled asset kit" claim was not true for type (audit finding B5).

The families now ship as WOFF2 files under `src/app/fonts/`, loaded with
`next/font/local`. Next still generates the same self-hosted `@font-face`
rules, preloads, and CSS variables, but it no longer makes outbound requests to
Google during `npm run build`. `next/font/local` leaves `@font-face` output in
the CSS, so no request to `fonts.googleapis.com` or `fonts.gstatic.com` happens
at build time or at runtime.

## Families and weights

| CSS variable     | Family            | Weights                     | Style  |
| ---------------- | ----------------- | --------------------------- | ------ |
| `--font-serif`   | Instrument Serif  | 400                         | normal |
| `--font-serif`   | Instrument Serif  | 400                         | italic |
| `--font-display` | Plus Jakarta Sans | 400, 500, 600, 700          | normal |
| `--font-mono`    | JetBrains Mono    | 400, 500, 600               | normal |

These match the previous `next/font/google` configuration exactly. Each family
uses `display: "swap"`. The CSS variables are consumed in `tailwind.config.ts`
(`fontFamily.display`, `fontFamily.serif`, `fontFamily.mono`) and therefore by
the `font-display` body class. `globals.css` does not hardcode font stacks; it
leaves typography to those variables, so no change was needed there.

## Files

All files live in `src/app/fonts/` and are the `latin` subset.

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

Total: 9 files, 246848 bytes. Every file starts with the WOFF2 signature
`wOF2` (bytes `77 4F 46 32`). Plus Jakarta Sans and JetBrains Mono are variable
fonts on Google Fonts, so the per-weight files within each family are
byte-identical; the `src` entries pin the intended weight and Next maps it to
the `wght` axis.

## License summary

All three families are licensed under the SIL Open Font License, Version 1.1,
which allows bundling and redistribution inside an application. Verbatim
license texts are in `src/app/fonts/licenses/`:

| File                                     | Source                                                      |
| ---------------------------------------- | ----------------------------------------------------------- |
| `instrument-serif-OFL.txt`               | `ofl/instrumentserif/OFL.txt` in `google/fonts`             |
| `plus-jakarta-sans-OFL.txt`              | `ofl/plusjakartasans/OFL.txt` in `google/fonts`             |
| `jetbrains-mono-OFL.txt`                 | `ofl/jetbrainsmono/OFL.txt` in `google/fonts`               |

All three were fetched from
`https://raw.githubusercontent.com/google/fonts/main/<path>` and returned HTTP
200, so no path correction was needed. Copyright lines:

- Instrument Serif: Copyright 2022 The Instrument Serif Project Authors
- Plus Jakarta Sans: Copyright 2020 The Plus Jakarta Sans Project Authors
- JetBrains Mono: Copyright 2020 The JetBrains Mono Project Authors

## How to regenerate

Request the CSS with a browser User-Agent so Google returns WOFF2 rather than
TTF. Then download the `latin` block URL for each family/weight/style. This
Node script does the parse and download; run it from the repo root:

```bash
node --input-type=module -e '
import { writeFile } from "node:fs/promises";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
const css = await (await fetch("https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap", { headers: { "User-Agent": UA } })).text();
const blocks = [...css.matchAll(/\/\*\s*([^*]+?)\s*\*\/\s*@font-face\s*\{([\s\S]*?)\}/g)];
for (const [, subset, body] of blocks) {
  if (subset.trim() !== "latin") continue;
  const family = body.match(/font-family:\s*.([^;]+)./)[1].trim();
  const style = body.match(/font-style:\s*(\w+)/)[1];
  const weight = body.match(/font-weight:\s*(\d+)/)[1];
  const url = body.match(/url\((https:[^)]+)\)/)[1];
  const name = `${family.toLowerCase().replace(/\s+/g, "-")}-${weight}-${style}.woff2`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  await writeFile(`src/app/fonts/${name}`, Buffer.from(await res.arrayBuffer()));
  console.log(name, url);
}
'
```

Or do it by hand:

1. Open the CSS2 URL above with a browser User-Agent.
2. For each family, keep only the block whose comment is `/* latin */`.
3. Copy the `https://fonts.gstatic.com/...woff2` URL into
   `src/app/fonts/<family>-<weight>-<style>.woff2`.
4. Confirm the files: `file src/app/fonts/*.woff2` should report `WebFont` or
   `node -e "for (const f of require('fs').readdirSync('src/app/fonts')) if (f.endsWith('.woff2')) console.log(f, require('fs').readFileSync('src/app/fonts/'+f).subarray(0,4).toString())"`
   should print `wOF2`.
5. Keep the file names in sync with `src` in `src/app/layout.tsx`.

## Offline guarantee

With this change, `npm run build` succeeds without network access to Google
Fonts. If a family or weight is missing, `next/font/local` fails the build with
a local path error instead of silently falling back to a network fetch.

See `src/app/fonts/README.md` for the asset-level summary.

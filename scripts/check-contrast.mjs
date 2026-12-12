#!/usr/bin/env node
/**
 * Off by One contrast audit.
 *
 * Dependency free. Scans src/**\/*.tsx and src/**\/*.css for Tailwind color
 * utilities (text-[#hex], bg-[#hex], border-[#hex], text-obo-*, bg-obo-*),
 * infers the nearest background from JSX indentation, and computes WCAG 2.1
 * contrast ratios.
 *
 * Rules:
 *   normal text  < 24px, or < 18.66px and not bold   -> 4.5:1
 *   large text   >= 24px, or >= 18.66px and bold     -> 3:1
 *
 * Exit codes:
 *   0  every normal-text pair clears 4.5:1
 *   1  at least one normal-text pair fails
 *
 * Usage:
 *   node scripts/check-contrast.mjs
 *   node scripts/check-contrast.mjs --json
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = process.cwd();
const SRC = join(ROOT, "src");
const JSON_MODE = process.argv.includes("--json");

/** Core palette used across the app. */
const PALETTE = {
  obsidian: "#111417",
  elevated: "#13171B",
  panel: "#161B20",
  paper: "#EFECE6",
  white: "#FFFFFF",
  slate: "#55616D",
  "slate-muted": "#7C8792",
  "slate-light": "#A6B0B9",
  "body-soft": "#B8C1CA",
  terracotta: "#C85A32",
  "terracotta-soft": "#E8845E",
  "terracotta-aa": "#B24822",
  hairline: "#262C33",
  "hairline-strong": "#36404A",
};

const HEX_TO_NAME = new Map(
  Object.entries(PALETTE).map(([name, hex]) => [normalizeHex(hex), name]),
);

const TAILWIND_NAMED = {
  "obo-obsidian": "#111417",
  "obo-elevated": "#13171B",
  "obo-panel": "#161B20",
  "obo-paper": "#EFECE6",
  "obo-white": "#FFFFFF",
  "obo-slate": "#55616D",
  "obo-slate-muted": "#7C8792",
  "obo-slate-light": "#A6B0B9",
  "obo-terracotta": "#C85A32",
  "obo-terracotta-soft": "#E8845E",
  "obo-terracotta-aa": "#B24822",
  "obo-hairline": "#262C33",
  "obo-hairline-strong": "#36404A",
  // Documented ramp from tailwind.config.ts / docs/TOKENS.md.
  "obo-surface-deep": "#0B0E11",
  "obo-surface-0": "#0D1013",
  "obo-surface-1": "#0E1114",
  "obo-surface-2": "#111417",
  "obo-surface-3": "#13171B",
  "obo-surface-4": "#14191E",
  "obo-surface-5": "#151A1F",
  "obo-surface-6": "#161B20",
  "obo-surface-7": "#1B2228",
  "obo-surface-8": "#1C2228",
  "obo-surface-raised": "#191E23",
  "obo-surface-notice": "#12171B",
  "obo-surface-danger": "#251411",
  "obo-surface-ending": "#1B1310",
  "obo-text-muted": "#7C8792",
  "obo-text-soft": "#B8C1CA",
  "obo-text-link": "#C8D1D9",
  "obo-logo-subtitle": "#9BA5AF",
  "obo-arch-grey": "#D6D1C7",
  "obo-hairline-soft": "#1E242A",
  "obo-hairline-control": "#2E363E",
  "obo-hairline-separator": "#3C4650",
  "obo-hairline-hover": "#4A5560",
};

const SIZE_PX = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  "2xl": 24,
  "3xl": 30,
  "4xl": 36,
  "5xl": 48,
  "6xl": 60,
  "7xl": 72,
  "8xl": 96,
  "9xl": 128,
};

/* ---------- color math ---------- */

function normalizeHex(value) {
  let hex = String(value).trim().replace(/^#/, "").toUpperCase();
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((char) => char + char)
      .join("");
  }
  if (hex.length === 8) {
    hex = hex.slice(0, 6);
  }
  return `#${hex}`;
}

function hexToRgb(hex) {
  const normalized = normalizeHex(hex).slice(1);
  return {
    r: Number.parseInt(normalized.slice(0, 2), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    b: Number.parseInt(normalized.slice(4, 6), 16),
  };
}

function channelToLinear(value) {
  const channel = value / 255;
  return channel <= 0.03928
    ? channel / 12.92
    : Math.pow((channel + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  return (
    0.2126 * channelToLinear(r) +
    0.7152 * channelToLinear(g) +
    0.0722 * channelToLinear(b)
  );
}

function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

function blend(fgHex, alphaPercent, bgHex) {
  const alpha = Math.min(100, Math.max(0, alphaPercent)) / 100;
  if (alpha >= 1 || !bgHex) {
    return normalizeHex(fgHex);
  }
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  const mix = (front, back) => Math.round(front * alpha + back * (1 - alpha));
  return rgbToHex(mix(fg.r, bg.r), mix(fg.g, bg.g), mix(fg.b, bg.b));
}

function rgbToHex(r, g, b) {
  const part = (value) =>
    Math.min(255, Math.max(0, value)).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`.toUpperCase();
}

/* ---------- file walking ---------- */

function walk(dir, extensions, output = []) {
  if (!existsSync(dir)) {
    return output;
  }
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, extensions, output);
    } else if (extensions.some((extension) => entry.name.endsWith(extension))) {
      output.push(full);
    }
  }
  return output;
}

function rel(file) {
  return relative(ROOT, file).split(sep).join("/");
}

/* ---------- extraction ---------- */

const ARBITRARY_COLOR =
  /\b(text|bg|border)-\[(#[0-9a-fA-F]{3,8})\](?:\/(\d{1,3}))?/g;
const NAMED_COLOR = /\b(text|bg)-(obo-[a-z0-9-]+)(?:\/(\d{1,3}))?/g;
const WHITE_TEXT = /\btext-white\b/g;
const SIZE_TOKEN =
  /\btext-(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl|8xl|9xl|\[(\d+(?:\.\d+)?)(px|rem)\])(?![a-z0-9-])/g;
const BOLD_TOKEN = /\bfont-(bold|semibold|extrabold)\b/;

function extractLine(line) {
  const foregrounds = [];
  const backgrounds = [];
  const sizes = [];
  let borders = 0;

  for (const match of line.matchAll(ARBITRARY_COLOR)) {
    const [, prefix, hex, alpha] = match;
    if (prefix === "border") {
      borders += 1;
      continue;
    }
    const token = {
      hex: normalizeHex(hex),
      alpha: alpha === undefined ? 100 : Number.parseInt(alpha, 10),
      index: match.index ?? 0,
      prefix,
      utility: match[0],
    };
    if (prefix === "text") {
      foregrounds.push(token);
    } else {
      backgrounds.push(token);
    }
  }

  for (const match of line.matchAll(NAMED_COLOR)) {
    const [, prefix, name, alpha] = match;
    const hex = TAILWIND_NAMED[name];
    if (!hex) {
      continue;
    }
    const token = {
      hex: normalizeHex(hex),
      alpha: alpha === undefined ? 100 : Number.parseInt(alpha, 10),
      index: match.index ?? 0,
      prefix,
      utility: match[0],
      named: name,
    };
    if (prefix === "text") {
      foregrounds.push(token);
    } else {
      backgrounds.push(token);
    }
  }

  for (const match of line.matchAll(WHITE_TEXT)) {
    foregrounds.push({
      hex: "#FFFFFF",
      alpha: 100,
      index: match.index ?? 0,
      prefix: "text",
      utility: match[0],
      named: "white",
    });
  }

  for (const match of line.matchAll(SIZE_TOKEN)) {
    let px = SIZE_PX[match[1]];
    if (px === undefined && match[2] !== undefined) {
      px = Number.parseFloat(match[2]) * (match[3] === "rem" ? 16 : 1);
    }
    if (Number.isFinite(px)) {
      sizes.push(px);
    }
  }

  return {
    foregrounds,
    backgrounds,
    sizes,
    borders,
    bold: BOLD_TOKEN.test(line),
  };
}

function variantBefore(line, index) {
  const before = line.slice(Math.max(0, index - 12), index);
  const match = /(disabled|placeholder|hover|focus|focus-visible|selection|group-hover):$/.exec(
    before,
  );
  return match ? match[1] : "base";
}

function indentOf(line) {
  const match = /^[ \t]*/.exec(line);
  return match ? match[0].replace(/\t/g, "  ").length : 0;
}

/* ---------- audit ---------- */

function auditFile(file) {
  const content = readFileSync(file, "utf8");
  const lines = content.split(/\r?\n/);
  const records = [];
  const stack = [];
  let borderCount = 0;

  lines.forEach((line, lineIndex) => {
    const trimmed = line.trim();
    if (
      trimmed === "" ||
      trimmed.startsWith("//") ||
      trimmed.startsWith("/*") ||
      trimmed.startsWith("*")
    ) {
      return;
    }

    const indent = indentOf(line);
    const isClosing = trimmed.startsWith("</");
    const isOpening = !isClosing && trimmed.startsWith("<");

    if (isClosing) {
      while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
        stack.pop();
      }
      return;
    }

    if (isOpening) {
      while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
        stack.pop();
      }
    }

    const inherited = stack[stack.length - 1] ?? null;
    const inheritedBg = inherited?.bg ?? null;

    const { foregrounds, backgrounds, sizes, borders, bold } = extractLine(line);
    borderCount += borders;

    // Only resting-state backgrounds set the surface. Variants such as
    // hover:bg-* or disabled:bg-* do not describe the default state.
    const baseBackgrounds = backgrounds.filter(
      (token) => variantBefore(line, token.index) === "base",
    );

    let sameLineBg = null;
    if (baseBackgrounds.length > 0) {
      let cursor = inheritedBg;
      for (const token of baseBackgrounds) {
        cursor = cursor
          ? blend(token.hex, token.alpha, cursor)
          : normalizeHex(token.hex);
      }
      sameLineBg = cursor;
    }

    // Hover backgrounds replace the resting surface. They still carry the
    // resting text color, so they are a second contrast surface to test.
    const hoverBackgrounds = backgrounds.filter(
      (token) => variantBefore(line, token.index) === "hover",
    );
    let hoverBg = null;
    if (hoverBackgrounds.length > 0) {
      let cursor = inheritedBg;
      for (const token of hoverBackgrounds) {
        cursor = cursor
          ? blend(token.hex, token.alpha, cursor)
          : normalizeHex(token.hex);
      }
      hoverBg = cursor;
    }

    const effectiveBg = sameLineBg ?? inheritedBg;
    const lineSize = sizes.length > 0 ? Math.max(...sizes) : null;
    const effectiveSize = lineSize ?? inherited?.size ?? null;
    const effectiveBold = bold || inherited?.bold || false;

    const hoverForegrounds = foregrounds.filter(
      (token) => variantBefore(line, token.index) === "hover",
    );
    const hoverTextToken =
      hoverForegrounds.length > 0
        ? hoverForegrounds[hoverForegrounds.length - 1]
        : null;

    for (const token of foregrounds) {
      const variant = variantBefore(line, token.index);

      // Hover text is state-specific and is evaluated against the hover
      // surface below, not against the resting surface.
      if (variant === "hover") {
        continue;
      }

      const decorative = line.includes('aria-hidden="true"');
      const disabled = variant === "disabled";
      const large =
        (effectiveSize !== null && effectiveSize >= 24) ||
        (effectiveSize !== null && effectiveSize >= 18.66 && effectiveBold);
      const thresholdFor = large ? 3 : 4.5;

      let fg = normalizeHex(token.hex);
      let bg = effectiveBg ? normalizeHex(effectiveBg) : null;

      if (bg && token.alpha < 100) {
        fg = blend(fg, token.alpha, bg);
      }

      let status;
      let threshold = null;
      let ratio = null;

      if (decorative) {
        status = "decorative";
      } else if (disabled) {
        status = "disabled";
      } else if (!bg) {
        status = "unknown";
      } else {
        ratio = contrastRatio(fg, bg);
        threshold = thresholdFor;
        const passes = ratio + 0.005 >= threshold;
        if (!passes) {
          status = "fail";
        } else if (large && ratio < 4.5) {
          status = "large-pass";
        } else {
          status = "pass";
        }
      }

      records.push({
        file: rel(file),
        line: lineIndex + 1,
        foreground: fg,
        foregroundName: HEX_TO_NAME.get(fg) ?? null,
        background: bg,
        backgroundName: bg ? HEX_TO_NAME.get(bg) ?? null : null,
        utility: token.utility.trim(),
        variant,
        state: "base",
        fontSize: effectiveSize,
        threshold,
        ratio: ratio === null ? null : Math.round(ratio * 100) / 100,
        status,
      });

      if (
        hoverBg &&
        bg &&
        normalizeHex(hoverBg) !== bg &&
        variant === "base" &&
        !decorative &&
        !disabled
      ) {
        const hoverSource = hoverTextToken ?? token;
        const hoverFg =
          hoverSource.alpha < 100
            ? blend(hoverSource.hex, hoverSource.alpha, hoverBg)
            : normalizeHex(hoverSource.hex);
        const hoverRatio = contrastRatio(hoverFg, normalizeHex(hoverBg));
        if (hoverRatio + 0.005 < thresholdFor) {
          records.push({
            file: rel(file),
            line: lineIndex + 1,
            foreground: hoverFg,
            foregroundName: HEX_TO_NAME.get(hoverFg) ?? null,
            background: normalizeHex(hoverBg),
            backgroundName: HEX_TO_NAME.get(normalizeHex(hoverBg)) ?? null,
            utility: (hoverTextToken ?? token).utility.trim(),
            variant,
            state: "hover",
            fontSize: effectiveSize,
            threshold: thresholdFor,
            ratio: Math.round(hoverRatio * 100) / 100,
            status: "fail",
          });
        }
      }
    }

    if (isOpening) {
      // Elements are tracked by their opening-tag indentation. Attribute
      // lines are merged into that frame below so multi-line tags keep the
      // background and font size they declare.
      stack.push({
        indent,
        bg: effectiveBg,
        size: effectiveSize,
        bold: effectiveBold,
      });
    } else if (inherited) {
      if (sameLineBg) {
        inherited.bg = sameLineBg;
      }
      if (lineSize !== null) {
        inherited.size = Math.max(inherited.size ?? 0, lineSize);
      }
      if (bold) {
        inherited.bold = true;
      }
    }
  });

  return { records, borderCount };
}

const files = walk(SRC, [".tsx", ".css"]).sort();
const allRecords = [];
let borderTotal = 0;

for (const file of files) {
  const { records, borderCount } = auditFile(file);
  borderTotal += borderCount;
  allRecords.push(...records);
}

const deduped = [];
const seen = new Set();
for (const record of allRecords) {
  const key = [
    record.file,
    record.line,
    record.foreground,
    record.background,
    record.state,
    record.status,
  ].join("|");
  if (!seen.has(key)) {
    seen.add(key);
    deduped.push(record);
  }
}

const failures = deduped
  .filter((record) => record.status === "fail")
  .sort((a, b) => a.ratio - b.ratio);
const warnings = deduped
  .filter((record) => record.status === "large-pass")
  .sort((a, b) => a.ratio - b.ratio);
const unknown = deduped.filter((record) => record.status === "unknown");
const skipped = deduped.filter(
  (record) => record.status === "disabled" || record.status === "decorative",
);

/* ---------- output ---------- */

function pad(value, width) {
  const text = String(value);
  return text.length >= width ? text : text + " ".repeat(width - text.length);
}

function printRows(rows) {
  console.log(
    `${pad("FILE", 34)}${pad("LINE", 6)}${pad("FG", 10)}${pad("BG", 10)}${pad(
      "RATIO",
      7,
    )}${pad("REQ", 6)}${pad("STATE", 7)}SIZE`,
  );
  console.log("-".repeat(93));
  for (const row of rows) {
    console.log(
      `${pad(row.file, 34)}${pad(row.line, 6)}${pad(row.foreground, 10)}${pad(
        row.background ?? "unknown",
        10,
      )}${pad(row.ratio === null ? "n/a" : row.ratio.toFixed(2), 7)}${pad(
        row.threshold ?? "-",
        6,
      )}${pad(row.state ?? "base", 7)}${
        row.fontSize === null ? "-" : `${row.fontSize}px`
      }`,
    );
  }
}

const result = {
  tool: "check-contrast",
  palette: PALETTE,
  filesScanned: files.length,
  textTokens: deduped.length,
  borderTokens: borderTotal,
  failures,
  warnings,
  unknown,
  skipped: {
    count: skipped.length,
    disabled: skipped.filter((record) => record.status === "disabled").length,
    decorative: skipped.filter((record) => record.status === "decorative").length,
  },
  pass: failures.length === 0,
};

if (JSON_MODE) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.pass ? 0 : 1);
}

console.log("Off by One contrast audit (WCAG 2.1)");
console.log(
  `Scanned ${files.length} files, ${deduped.length} text color pairs, ${borderTotal} border tokens.`,
);
console.log("");

if (failures.length > 0) {
  console.log(`FAIL: ${failures.length} normal-text pair(s) below 4.5:1`);
  printRows(failures);
  console.log("");
} else {
  console.log("No normal-text contrast failures.");
}

if (warnings.length > 0) {
  console.log(
    `ADVISORY: ${warnings.length} large-text pair(s) below 4.5:1 but at or above the 3:1 large-text floor`,
  );
  printRows(warnings);
  console.log("");
}

if (unknown.length > 0) {
  console.log(`UNKNOWN: ${unknown.length} pair(s) with no inferable parent background`);
  for (const row of unknown.slice(0, 10)) {
    console.log(`  ${row.file}:${row.line} ${row.foreground} on unknown`);
  }
  if (unknown.length > 10) {
    console.log(`  ... ${unknown.length - 10} more`);
  }
  console.log("");
}

console.log(
  `Skipped: ${skipped.length} (${result.skipped.disabled} disabled controls, ${result.skipped.decorative} decorative/aria-hidden).`,
);

if (failures.length === 0) {
  console.log("");
  console.log(
    "PASS: every normal-text foreground clears 4.5:1 on its inferred background.",
  );
  process.exit(0);
}

console.log("");
console.log(
  `FAILED: ${failures.length} pair(s) need a darker surface or a lighter text token.`,
);
process.exit(1);

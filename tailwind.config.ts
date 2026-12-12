import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        obo: {
          // Base surfaces (legacy names kept for compatibility).
          obsidian: "#111417",
          elevated: "#13171B",
          panel: "#161B20",
          "obsidian-surface": "#191E23",
          paper: "#EFECE6",
          white: "#FFFFFF",

          // Documented near-black surface ramp. Ordered deep to bright.
          // Values match docs/TOKENS.md; change both together.
          "surface-deep": "#0B0E11",
          "surface-0": "#0D1013",
          "surface-1": "#0E1114",
          "surface-2": "#111417",
          "surface-3": "#13171B",
          "surface-4": "#14191E",
          "surface-5": "#151A1F",
          "surface-6": "#161B20",
          "surface-7": "#1B2228",
          "surface-8": "#1C2228",
          "surface-raised": "#191E23",
          "surface-notice": "#12171B",
          "surface-danger": "#251411",
          "surface-ending": "#1B1310",

          // Text ramp.
          slate: "#55616D",
          "slate-muted": "#7C8792",
          "slate-light": "#A6B0B9",
          "text-muted": "#7C8792",
          "text-soft": "#B8C1CA",
          "text-link": "#C8D1D9",
          "logo-subtitle": "#9BA5AF",

          // Brand accents.
          terracotta: "#C85A32",
          "terracotta-soft": "#E8845E",
          "terracotta-aa": "#B24822",
          "arch-grey": "#D6D1C7",

          // Hairlines and control boundaries.
          "hairline-soft": "#1E242A",
          hairline: "#262C33",
          "hairline-control": "#2E363E",
          "hairline-strong": "#36404A",
          "hairline-separator": "#3C4650",
          "hairline-hover": "#4A5560",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Plus Jakarta Sans", "Inter", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Instrument Serif", "Newsreader", "Georgia", "serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "IBM Plex Mono", "ui-monospace", "monospace"],
      },
      borderRadius: {
        none: "0px",
        sharp: "2px",
        control: "3px",
      },
      transitionTimingFunction: {
        swiss: "cubic-bezier(0.23, 1, 0.32, 1)",
      },
    },
  },
  plugins: [],
};

export default config;

// Tailwind CSS theme extension for Off by One
export const offByOneTailwindTheme = {
  extend: {
    colors: {
      obo: {
        obsidian: "#111417",
        elevated: "#13171B",
        panel: "#161B20",
        paper: "#EFECE6",
        slate: "#55616D",
        "slate-muted": "#7C8792",
        "slate-light": "#A6B0B9",
        terracotta: "#C85A32",
        "terracotta-aa": "#B24822",
        hairline: "#262C33",
      },
    },
    fontFamily: {
      display: ["var(--font-display)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
      serif: ["var(--font-serif)", "Instrument Serif", "Georgia", "serif"],
      mono: ["var(--font-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
    },
  },
};

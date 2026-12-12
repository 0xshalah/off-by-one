import React from "react";

export type OffByOneLogoVariant = "icon" | "compact" | "horizontal" | "stacked";
export type OffByOneLogoTheme = "dark" | "light" | "mono" | "white";

export interface OffByOneLogoProps {
  variant?: OffByOneLogoVariant;
  theme?: OffByOneLogoTheme;
  /** Symbol width/height in pixels (wordmark scales proportionally) */
  size?: number;
  /** Activates subtle warm landline signal pulse when Call 01 / callback is ringing */
  ringing?: boolean;
  /** Enables interactive +-1 grid-unit offset alignment on hover */
  interactive?: boolean;
  className?: string;
  showSubtitle?: boolean;
}

const LEFT_ARC_PATH = "M 142.00,52.28 A 116.00,116.00 0 1,0 142.00,283.72 L 142.00,237.54 A 70.00,70.00 0 1,1 142.00,98.46 Z";
const RIGHT_ARC_PATH = "M 158.00,44.28 A 116.00,116.00 0 1,1 158.00,275.72 L 158.00,229.54 A 70.00,70.00 0 1,0 158.00,90.46 Z";

const THEME_MAP: Record<
  OffByOneLogoTheme,
  { ring: string; dot: string; wordmark: string; subtitle: string }
> = {
  dark: {
    ring: "#EFECE6",
    dot: "#C85A32",
    wordmark: "#EFECE6",
    subtitle: "#9BA5AF",
  },
  light: {
    ring: "#111417",
    dot: "#C85A32",
    wordmark: "#111417",
    subtitle: "#55616D",
  },
  white: {
    ring: "#FFFFFF",
    dot: "#FFFFFF",
    wordmark: "#FFFFFF",
    subtitle: "rgba(255,255,255,0.78)",
  },
  mono: {
    ring: "#111417",
    dot: "#111417",
    wordmark: "#111417",
    subtitle: "#55616D",
  },
};

/**
 * Off by One Brand Logo Component
 * Swiss editorial geometry with interactive +-1 offset hover and landline ringing pulse.
 * Honors prefers-reduced-motion automatically via design-tokens.css.
 */
export const OffByOneLogo: React.FC<OffByOneLogoProps> = ({
  variant = "compact",
  theme = "dark",
  size = 32,
  ringing = false,
  interactive = true,
  className = "",
  showSubtitle,
}) => {
  const palette = THEME_MAP[theme];
  const renderSub = showSubtitle ?? (variant === "horizontal" || variant === "stacked");

  const mark = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={variant !== "icon"}
      role={variant === "icon" ? "img" : undefined}
      aria-label={variant === "icon" ? "Off by One: Serialized Voice Fiction" : undefined}
      className={`obo-mark ${interactive ? "obo-mark-interactive" : ""} ${ringing ? "obo-mark-ringing" : ""}`}
      style={{ flexShrink: 0, display: "block", overflow: "visible" }}
    >
      <path d={LEFT_ARC_PATH} fill={palette.ring} />
      <path className="obo-right-arc" d={RIGHT_ARC_PATH} fill={palette.ring} />
      <rect
        className="obo-signal-dot"
        x="236"
        y="40"
        width="36"
        height="36"
        fill={palette.dot}
      />
    </svg>
  );

  if (variant === "icon") {
    return <span className={className} style={{ display: "inline-flex" }}>{mark}</span>;
  }

  const isStacked = variant === "stacked";
  const fontSize = Math.round(size * (isStacked ? 0.36 : 0.62));
  const subSize = Math.max(9, Math.round(size * (isStacked ? 0.115 : 0.185)));

  return (
    <span
      role="img"
      aria-label="Off by One: Five Calls, One Memory"
      className={`obo-lockup ${interactive ? "obo-lockup-interactive" : ""} ${className}`}
      style={{
        display: "inline-flex",
        flexDirection: isStacked ? "column" : "row",
        alignItems: "center",
        gap: isStacked ? Math.round(size * 0.18) : Math.round(size * 0.30),
        lineHeight: 1,
        userSelect: "none",
      }}
    >
      {mark}
      <span
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: isStacked ? "center" : "flex-start",
          gap: Math.max(4, Math.round(size * 0.10)),
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-display, 'Plus Jakarta Sans', 'Inter', system-ui, sans-serif)",
            fontSize,
            fontWeight: 600,
            letterSpacing: "-0.028em",
            color: palette.wordmark,
            whiteSpace: "nowrap",
          }}
        >
          Off by One
        </span>
        {renderSub && (
          <span
            style={{
              fontFamily: "var(--font-mono, 'JetBrains Mono', ui-monospace, monospace)",
              fontSize: subSize,
              fontWeight: 500,
              letterSpacing: "0.14em",
              color: palette.subtitle,
              textTransform: "uppercase",
              whiteSpace: "nowrap",
            }}
          >
            FIVE CALLS / ONE MEMORY
          </span>
        )}
      </span>
    </span>
  );
};

export default OffByOneLogo;

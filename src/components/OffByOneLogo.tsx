import React from "react";

export type OffByOneLogoVariant =
  | "icon"
  | "compact"
  | "horizontal"
  | "stacked"
  | "badge"
  | "card";
export type OffByOneLogoTheme = "dark" | "light" | "mono" | "white";

export interface OffByOneLogoProps {
  variant?: OffByOneLogoVariant;
  theme?: OffByOneLogoTheme;
  /**
   * Base size in pixels. The mark variants use it as the square mark size.
   * badge uses it as the square plate size. card uses it as a base unit:
   * width = 6 x size and height = 2 x size, so size={160} renders the native
   * 960 x 320 nameplate and the 3:1 ratio is always preserved.
   */
  size?: number;
  /** Activates subtle warm landline signal pulse when Call 01 / callback is ringing */
  ringing?: boolean;
  /** Enables interactive +-1 grid-unit offset alignment on hover */
  interactive?: boolean;
  className?: string;
  showSubtitle?: boolean;
  /** Optional accessible name override. Defaults keep the brand labels. */
  ariaLabel?: string;
}

const LEFT_ARC_PATH =
  "M 142.00,52.28 A 116.00,116.00 0 1,0 142.00,283.72 L 142.00,237.54 A 70.00,70.00 0 1,1 142.00,98.46 Z";
const RIGHT_ARC_PATH =
  "M 158.00,44.28 A 116.00,116.00 0 1,1 158.00,275.72 L 158.00,229.54 A 70.00,70.00 0 1,0 158.00,90.46 Z";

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

const BADGE_THEME_MAP: Record<
  OffByOneLogoTheme,
  { plate: string; stroke: string; ring: string; dot: string }
> = {
  dark: {
    plate: "#111417",
    stroke: "#262C33",
    ring: "#EFECE6",
    dot: "#C85A32",
  },
  light: {
    plate: "#EFECE6",
    stroke: "#D6D1C7",
    ring: "#111417",
    dot: "#C85A32",
  },
  mono: {
    plate: "transparent",
    stroke: "#111417",
    ring: "#111417",
    dot: "#111417",
  },
  white: {
    plate: "#111417",
    stroke: "#262C33",
    ring: "#FFFFFF",
    dot: "#FFFFFF",
  },
};

const CARD_THEME_MAP: Record<
  OffByOneLogoTheme,
  {
    plate: string;
    border: string;
    strip: string;
    mark: string;
    wordmark: string;
    subtitle: string;
  }
> = {
  dark: {
    plate: "#111417",
    border: "#262C33",
    strip: "#C85A32",
    mark: "#EFECE6",
    wordmark: "#EFECE6",
    subtitle: "#9BA5AF",
  },
  light: {
    plate: "#EFECE6",
    border: "#D6D1C7",
    strip: "#C85A32",
    mark: "#111417",
    wordmark: "#111417",
    subtitle: "#55616D",
  },
  mono: {
    plate: "transparent",
    border: "#111417",
    strip: "#111417",
    mark: "#111417",
    wordmark: "#111417",
    subtitle: "#111417",
  },
  white: {
    plate: "#111417",
    border: "#262C33",
    strip: "#C85A32",
    mark: "#FFFFFF",
    wordmark: "#FFFFFF",
    subtitle: "rgba(255,255,255,0.78)",
  },
};

/**
 * Off by One brand logo.
 *
 * Swiss editorial geometry with the +-1 offset hover motion and the landline
 * ringing pulse. No "use client" and no CSS import: this stays a pure,
 * SSR-safe component, and globals.css owns the .obo-* motion classes.
 */
export const OffByOneLogo: React.FC<OffByOneLogoProps> = ({
  variant = "compact",
  theme = "dark",
  size = 32,
  ringing = false,
  interactive = true,
  className = "",
  showSubtitle,
  ariaLabel,
}) => {
  const palette = THEME_MAP[theme];
  const renderSub =
    showSubtitle ??
    (variant === "horizontal" || variant === "stacked" || variant === "card");
  const iconLabel = ariaLabel ?? "Off by One: Serialized Voice Fiction";
  const lockupLabel = ariaLabel ?? "Off by One: Five Calls, One Memory";

  const mark = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={variant !== "icon"}
      role={variant === "icon" ? "img" : undefined}
      aria-label={variant === "icon" ? iconLabel : undefined}
      focusable="false"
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
    return (
      <span className={className} style={{ display: "inline-flex" }}>
        {mark}
      </span>
    );
  }

  if (variant === "badge") {
    const badge = BADGE_THEME_MAP[theme];

    return (
      <span className={className} style={{ display: "inline-flex" }}>
        <svg
          width={size}
          height={size}
          viewBox="0 0 320 320"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={iconLabel}
          focusable="false"
          className={`obo-mark obo-badge ${interactive ? "obo-mark-interactive" : ""} ${ringing ? "obo-mark-ringing" : ""}`}
          style={{ flexShrink: 0, display: "block" }}
        >
          <rect
            x="4"
            y="4"
            width="312"
            height="312"
            rx="6"
            fill={badge.plate}
            stroke={badge.stroke}
            strokeWidth="4"
          />
          <g transform="translate(160,160) scale(0.72) translate(-160,-160)">
            <path d={LEFT_ARC_PATH} fill={badge.ring} />
            <path
              className="obo-right-arc"
              d={RIGHT_ARC_PATH}
              fill={badge.ring}
            />
            <rect
              className="obo-signal-dot"
              x="236"
              y="40"
              width="36"
              height="36"
              fill={badge.dot}
            />
          </g>
        </svg>
      </span>
    );
  }

  if (variant === "card") {
    const card = CARD_THEME_MAP[theme];
    const cardWidth = size * 6;
    const cardHeight = size * 2;

    return (
      <span className={className} style={{ display: "inline-flex" }}>
        <svg
          width={cardWidth}
          height={cardHeight}
          viewBox="0 0 960 320"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={lockupLabel}
          focusable="false"
          className={`obo-card ${interactive ? "obo-lockup-interactive" : ""} ${ringing ? "obo-mark-ringing" : ""}`}
          style={{
            flexShrink: 0,
            display: "block",
            maxWidth: "100%",
            height: "auto",
          }}
        >
          <rect
            x="2"
            y="2"
            width="956"
            height="316"
            rx="4"
            fill={card.plate}
            stroke={card.border}
            strokeWidth="3"
          />
          <rect x="2" y="2" width="6" height="316" fill={card.strip} />
          <g transform="translate(66.0,57.6) scale(0.640)">
            <path d={LEFT_ARC_PATH} fill={card.mark} />
            <path
              className="obo-right-arc"
              d={RIGHT_ARC_PATH}
              fill={card.mark}
            />
            <rect
              className="obo-signal-dot"
              x="236"
              y="40"
              width="36"
              height="36"
              fill={card.strip}
            />
          </g>
          <text
            x="312.8"
            y="168"
            fill={card.wordmark}
            style={{
              fontFamily:
                "var(--font-display, 'Plus Jakarta Sans', 'Inter', system-ui, sans-serif)",
            }}
            fontSize="74"
            fontWeight="600"
            letterSpacing="-0.028em"
          >
            Off by One
          </text>
          {renderSub && (
            <text
              x="316.8"
              y="222"
              fill={card.subtitle}
              style={{
                fontFamily:
                  "var(--font-mono, 'JetBrains Mono', ui-monospace, monospace)",
              }}
              fontSize="18"
              fontWeight="500"
              letterSpacing="0.14em"
            >
              FIVE CALLS / ONE MEMORY
            </text>
          )}
        </svg>
      </span>
    );
  }

  const isStacked = variant === "stacked";
  const fontSize = Math.round(size * (isStacked ? 0.36 : 0.62));
  const subSize = Math.max(9, Math.round(size * (isStacked ? 0.115 : 0.185)));

  return (
    <span
      role="img"
      aria-label={lockupLabel}
      className={`obo-lockup ${interactive ? "obo-lockup-interactive" : ""} ${className}`}
      style={{
        display: "inline-flex",
        flexDirection: isStacked ? "column" : "row",
        alignItems: "center",
        gap: isStacked ? Math.round(size * 0.18) : Math.round(size * 0.3),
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
          gap: Math.max(4, Math.round(size * 0.1)),
        }}
      >
        <span
          style={{
            fontFamily:
              "var(--font-display, 'Plus Jakarta Sans', 'Inter', system-ui, sans-serif)",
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
              fontFamily:
                "var(--font-mono, 'JetBrains Mono', ui-monospace, monospace)",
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

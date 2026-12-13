/**
 * Pure helpers for the call stage signal meter.
 *
 * Levels are unitless 0..1, matching the Twilio "volume" event. Keeping the
 * math framework-free lets the meter run in a requestAnimationFrame loop
 * without touching React state on every frame.
 */

/** Fast attack: the meter rises quickly when audio starts. */
export const ATTACK_PER_FRAME = 0.35;

/** Slow release: the meter falls gently so the bars do not strobe. */
export const RELEASE_PER_FRAME = 0.08;

/** Zero level still leaves a faint bar so the meter reads as quiet, not broken. */
export const MIN_VISIBLE_SCALE = 0.04;

/** Clamps any numeric input to a unitless 0..1 meter level. */
export function toMeterUnit(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/**
 * One smoothing step toward `target`. Higher targets use `attack`; lower
 * targets use `release`. Both coefficients are per-frame fractions.
 */
export function smoothMeterLevel(
  current: number,
  target: number,
  attack: number = ATTACK_PER_FRAME,
  release: number = RELEASE_PER_FRAME,
): number {
  const from = toMeterUnit(current);
  const to = toMeterUnit(target);
  const coefficient = toMeterUnit(to >= from ? attack : release);
  return toMeterUnit(from + (to - from) * coefficient);
}

/**
 * Static shape scale for one bar: the bar's base height times the current
 * level, floored at MIN_VISIBLE_SCALE and capped at full height.
 */
export function barScale(basePercent: number, level: number): number {
  const base = toMeterUnit(basePercent / 100);
  return Math.max(MIN_VISIBLE_SCALE, Math.min(1, base * toMeterUnit(level)));
}

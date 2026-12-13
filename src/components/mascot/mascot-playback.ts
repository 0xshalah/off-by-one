/**
 * Pure playback rules for the ROTARY-04 mascot stage.
 *
 * Everything in this module is side-effect free and testable without a DOM.
 * The component owns the imperative video element; this module decides what
 * the component should attempt next.
 */

export type MascotVariant = "plate" | "colophon";
export type MascotMotion = "none" | "play";
export type MascotPlaybackState = "idle" | "paused" | "blocked" | "failed";
export type MascotMediaKind = "still" | "video";
export type MascotPlaybackAction =
  | "start"
  | "resume"
  | "pause"
  | "block"
  | "none";

/** Session flag written when the user explicitly pauses the loop. */
export const MASCOT_PAUSED_KEY = "obo.mascot.paused";
export const MASCOT_PAUSED_VALUE = "1";

export interface MotionEligibilityInput {
  variant: MascotVariant;
  motion: MascotMotion;
  enabled: boolean;
  reducedMotion: boolean;
  saveData: boolean;
}

export interface MascotStateInput extends MotionEligibilityInput {
  failed: boolean;
  paused: boolean;
}

/** True when the caller actually asked for the animated plate. */
export function requestsMotion(
  input: Pick<MotionEligibilityInput, "variant" | "motion" | "enabled">,
): boolean {
  return input.enabled && input.variant === "plate" && input.motion === "play";
}

/**
 * Motion is allowed only for the plate variant, only when explicitly
 * requested, and only when neither reduced motion nor data saver is active.
 */
export function isMotionEligible(input: MotionEligibilityInput): boolean {
  return (
    requestsMotion(input) && !input.reducedMotion && !input.saveData
  );
}

/** The motion control is hidden once blocked or after a media failure. */
export function shouldShowMotionControl(
  input: MotionEligibilityInput & { failed: boolean },
): boolean {
  return !input.failed && isMotionEligible(input);
}

export function resolveMascotState(
  input: MascotStateInput,
): MascotPlaybackState {
  if (input.failed) {
    return "failed";
  }

  if (!requestsMotion(input)) {
    return "idle";
  }

  if (!isMotionEligible(input)) {
    return "blocked";
  }

  return input.paused ? "paused" : "idle";
}

export interface ClickActionInput {
  eligible: boolean;
  failed: boolean;
  mounted: boolean;
  playing: boolean;
}

/** What the Play/Pause button should do on click. */
export function nextClickAction(
  input: ClickActionInput,
): MascotPlaybackAction {
  if (input.failed) {
    return "none";
  }

  if (!input.eligible) {
    return "block";
  }

  if (input.playing) {
    return "pause";
  }

  return input.mounted ? "resume" : "start";
}

export interface AmbientActionInput {
  eligible: boolean;
  failed: boolean;
  mounted: boolean;
  playing: boolean;
  userPaused: boolean;
  visible: boolean;
  documentHidden: boolean;
}

/**
 * What should happen without a click: pause when offscreen or hidden, resume
 * only when the user has not explicitly paused.
 */
export function nextAmbientAction(
  input: AmbientActionInput,
): MascotPlaybackAction {
  if (!input.eligible || input.failed) {
    return "none";
  }

  const shouldPlay =
    input.mounted &&
    !input.userPaused &&
    input.visible &&
    !input.documentHidden;

  if (shouldPlay && !input.playing) {
    return "resume";
  }

  if (!shouldPlay && input.playing) {
    return "pause";
  }

  return "none";
}

/** Structural subset of Storage so tests can pass an in-memory double. */
export interface MascotPausedStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function readPausedFlag(
  storage: MascotPausedStorage | null | undefined,
): boolean {
  if (!storage) {
    return false;
  }

  try {
    return storage.getItem(MASCOT_PAUSED_KEY) === MASCOT_PAUSED_VALUE;
  } catch {
    return false;
  }
}

/** Writes the flag on pause, clears it on play. Storage failures are ignored. */
export function writePausedFlag(
  storage: MascotPausedStorage | null | undefined,
  paused: boolean,
): void {
  if (!storage) {
    return;
  }

  try {
    if (paused) {
      storage.setItem(MASCOT_PAUSED_KEY, MASCOT_PAUSED_VALUE);
    } else {
      storage.removeItem(MASCOT_PAUSED_KEY);
    }
  } catch {
    // Private mode or a blocked storage partition: the stage still works,
    // it just cannot remember the pause across reloads.
  }
}

/** Safely reach sessionStorage in browsers and in SSR. */
export function getSessionStorage(): MascotPausedStorage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

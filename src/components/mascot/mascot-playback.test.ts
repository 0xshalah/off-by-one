import { describe, expect, it } from "vitest";

import {
  MASCOT_PAUSED_KEY,
  isMotionEligible,
  nextAmbientAction,
  nextClickAction,
  readPausedFlag,
  requestsMotion,
  resolveMascotState,
  shouldShowMotionControl,
  writePausedFlag,
  type MascotPausedStorage,
} from "./mascot-playback";

const baseEligibility = {
  variant: "plate" as const,
  motion: "play" as const,
  enabled: true,
  reducedMotion: false,
  saveData: false,
};

class MemoryStorage implements MascotPausedStorage {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

describe("requestsMotion", () => {
  it("requires the plate variant, motion=play, and enabled=true", () => {
    expect(requestsMotion(baseEligibility)).toBe(true);
    expect(requestsMotion({ ...baseEligibility, variant: "colophon" })).toBe(
      false,
    );
    expect(requestsMotion({ ...baseEligibility, motion: "none" })).toBe(false);
    expect(requestsMotion({ ...baseEligibility, enabled: false })).toBe(false);
  });
});

describe("isMotionEligible", () => {
  it("allows the plate loop when neither preference is set", () => {
    expect(isMotionEligible(baseEligibility)).toBe(true);
  });

  it("blocks reduced motion", () => {
    expect(
      isMotionEligible({ ...baseEligibility, reducedMotion: true }),
    ).toBe(false);
  });

  it("blocks data saver", () => {
    expect(isMotionEligible({ ...baseEligibility, saveData: true })).toBe(
      false,
    );
  });

  it("ignores motion=play on the colophon variant", () => {
    expect(
      isMotionEligible({ ...baseEligibility, variant: "colophon" }),
    ).toBe(false);
  });

  it("blocks a disabled stage", () => {
    expect(isMotionEligible({ ...baseEligibility, enabled: false })).toBe(
      false,
    );
  });
});

describe("shouldShowMotionControl", () => {
  it("shows the control only while motion is eligible and the loop is healthy", () => {
    expect(
      shouldShowMotionControl({ ...baseEligibility, failed: false }),
    ).toBe(true);
    expect(shouldShowMotionControl({ ...baseEligibility, failed: true })).toBe(
      false,
    );
    expect(
      shouldShowMotionControl({
        ...baseEligibility,
        reducedMotion: true,
        failed: false,
      }),
    ).toBe(false);
  });
});

describe("resolveMascotState", () => {
  const stateBase = { ...baseEligibility, failed: false, paused: false };

  it("stays idle for a static plate", () => {
    expect(resolveMascotState({ ...stateBase, motion: "none" })).toBe("idle");
  });

  it("stays idle for an eligible plate that has not been paused", () => {
    expect(resolveMascotState(stateBase)).toBe("idle");
  });

  it("reports paused after an explicit pause", () => {
    expect(resolveMascotState({ ...stateBase, paused: true })).toBe("paused");
  });

  it("reports blocked when reduced motion or save data wins", () => {
    expect(
      resolveMascotState({ ...stateBase, reducedMotion: true }),
    ).toBe("blocked");
    expect(resolveMascotState({ ...stateBase, saveData: true })).toBe(
      "blocked",
    );
  });

  it("reports failed after a media error, even if it was paused", () => {
    expect(resolveMascotState({ ...stateBase, failed: true, paused: true })).toBe(
      "failed",
    );
  });
});

describe("nextClickAction", () => {
  it("starts the loop on the first click", () => {
    expect(
      nextClickAction({
        eligible: true,
        failed: false,
        mounted: false,
        playing: false,
      }),
    ).toBe("start");
  });

  it("resumes an already mounted but paused loop", () => {
    expect(
      nextClickAction({
        eligible: true,
        failed: false,
        mounted: true,
        playing: false,
      }),
    ).toBe("resume");
  });

  it("pauses a playing loop", () => {
    expect(
      nextClickAction({
        eligible: true,
        failed: false,
        mounted: true,
        playing: true,
      }),
    ).toBe("pause");
  });

  it("blocks when motion is not eligible", () => {
    expect(
      nextClickAction({
        eligible: false,
        failed: false,
        mounted: false,
        playing: false,
      }),
    ).toBe("block");
  });

  it("does nothing after a media error", () => {
    expect(
      nextClickAction({
        eligible: true,
        failed: true,
        mounted: false,
        playing: false,
      }),
    ).toBe("none");
  });
});

describe("nextAmbientAction", () => {
  const ambientBase = {
    eligible: true,
    failed: false,
    mounted: true,
    playing: false,
    userPaused: false,
    visible: true,
    documentHidden: false,
  };

  it("resumes when the stage becomes visible again", () => {
    expect(nextAmbientAction(ambientBase)).toBe("resume");
    expect(
      nextAmbientAction({ ...ambientBase, visible: false, playing: false }),
    ).toBe("none");
  });

  it("pauses when scrolled offscreen", () => {
    expect(
      nextAmbientAction({ ...ambientBase, playing: true, visible: false }),
    ).toBe("pause");
  });

  it("pauses when the document is hidden", () => {
    expect(
      nextAmbientAction({ ...ambientBase, playing: true, documentHidden: true }),
    ).toBe("pause");
  });

  it("never resumes after an explicit user pause", () => {
    expect(
      nextAmbientAction({ ...ambientBase, userPaused: true, playing: false }),
    ).toBe("none");
  });

  it("does nothing without a mounted video or when blocked", () => {
    expect(
      nextAmbientAction({ ...ambientBase, mounted: false, playing: false }),
    ).toBe("none");
    expect(
      nextAmbientAction({ ...ambientBase, eligible: false, playing: false }),
    ).toBe("none");
  });

  it("does nothing after a media error", () => {
    expect(
      nextAmbientAction({ ...ambientBase, failed: true, playing: false }),
    ).toBe("none");
  });
});

describe("paused persistence", () => {
  it("round-trips the session flag", () => {
    const storage = new MemoryStorage();

    expect(readPausedFlag(storage)).toBe(false);

    writePausedFlag(storage, true);
    expect(storage.getItem(MASCOT_PAUSED_KEY)).toBe("1");
    expect(readPausedFlag(storage)).toBe(true);

    writePausedFlag(storage, false);
    expect(storage.getItem(MASCOT_PAUSED_KEY)).toBeNull();
    expect(readPausedFlag(storage)).toBe(false);
  });

  it("treats missing or unreadable storage as not paused", () => {
    expect(readPausedFlag(null)).toBe(false);
    expect(readPausedFlag(undefined)).toBe(false);

    const throwing: MascotPausedStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };

    expect(readPausedFlag(throwing)).toBe(false);
    expect(() => writePausedFlag(throwing, true)).not.toThrow();
    expect(() => writePausedFlag(null, false)).not.toThrow();
  });
});

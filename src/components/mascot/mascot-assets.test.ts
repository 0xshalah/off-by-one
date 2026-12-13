import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  MASCOT_ASSETS,
  MASCOT_IDLE_POSTER,
  MASCOT_IDLE_VIDEO,
  MASCOT_PLATE_16X9,
  MASCOT_PLATE_1X1,
} from "./mascot-assets";

const publicFile = (assetPath: string) =>
  join(process.cwd(), "public", assetPath.replace(/^\//, ""));

const ASCII_ONLY = /^[\x20-\x7e]+$/;

describe("ROTARY-04 asset manifest", () => {
  it("pins the four paths the stage is allowed to request", () => {
    expect(MASCOT_PLATE_16X9.path).toBe(
      "/assets/mascot/rotary-04-plate-16x9.webp",
    );
    expect(MASCOT_IDLE_POSTER.path).toBe(
      "/assets/mascot/rotary-04-idle-960-poster.webp",
    );
    expect(MASCOT_IDLE_VIDEO.path).toBe(
      "/assets/mascot/rotary-04-idle-960.mp4",
    );
    expect(MASCOT_PLATE_1X1.path).toBe(
      "/assets/mascot/rotary-04-plate-1x1.webp",
    );
    expect(MASCOT_ASSETS).toHaveLength(4);
  });

  it("declares the documented dimensions", () => {
    expect([MASCOT_PLATE_16X9.width, MASCOT_PLATE_16X9.height]).toEqual([
      960, 540,
    ]);
    expect([MASCOT_IDLE_POSTER.width, MASCOT_IDLE_POSTER.height]).toEqual([
      960, 540,
    ]);
    expect([MASCOT_IDLE_VIDEO.width, MASCOT_IDLE_VIDEO.height]).toEqual([
      960, 540,
    ]);
    expect([MASCOT_PLATE_1X1.width, MASCOT_PLATE_1X1.height]).toEqual([
      640, 640,
    ]);
  });

  it("keeps every manifest label ASCII with no em or en dash", () => {
    for (const asset of MASCOT_ASSETS) {
      expect(asset.label).toMatch(ASCII_ONLY);
      expect(asset.label).not.toContain("\u2013");
      expect(asset.label).not.toContain("\u2014");
    }
  });

  // This assertion is expected to fail until the asset worker lands the four
  // files under public/assets/mascot/. The paths above must not be changed to
  // make it pass.
  it("points every manifest path at a file under public/", () => {
    for (const asset of MASCOT_ASSETS) {
      expect(
        existsSync(publicFile(asset.path)),
        `missing public file for ${asset.path}`,
      ).toBe(true);
    }
  });
});

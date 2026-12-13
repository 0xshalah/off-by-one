/**
 * ROTARY-04 (MISDIAL) asset manifest.
 *
 * These are the only mascot files the stage may request. Keep the paths in
 * sync with the asset worker; they are asserted against public/ in
 * mascot-assets.test.ts. Labels stay ASCII and avoid em/en dashes so they can
 * be printed as Swiss spec tags without typographic substitutions.
 */
export interface MascotAsset {
  readonly path: string;
  readonly width: number;
  readonly height: number;
  readonly label: string;
}

/** 16:9 still plate. The always-present fallback for the plate variant. */
export const MASCOT_PLATE_16X9: MascotAsset = {
  path: "/assets/mascot/rotary-04-plate-16x9.webp",
  width: 960,
  height: 540,
  label: "ROTARY-04 plate still, 16 by 9",
};

/** Poster frame for the silent idle loop. */
export const MASCOT_IDLE_POSTER: MascotAsset = {
  path: "/assets/mascot/rotary-04-idle-960-poster.webp",
  width: 960,
  height: 540,
  label: "ROTARY-04 idle poster, 960 by 540",
};

/** Silent 4.5s idle loop. Mounted only after an explicit Play click. */
export const MASCOT_IDLE_VIDEO: MascotAsset = {
  path: "/assets/mascot/rotary-04-idle-960.mp4",
  width: 960,
  height: 540,
  label: "ROTARY-04 idle loop, 960 by 540, 4.5 seconds, no audio",
};

/** 1:1 colophon plate. Never paired with video. */
export const MASCOT_PLATE_1X1: MascotAsset = {
  path: "/assets/mascot/rotary-04-plate-1x1.webp",
  width: 640,
  height: 640,
  label: "ROTARY-04 colophon plate, 1 by 1",
};

export const MASCOT_ASSETS: readonly MascotAsset[] = [
  MASCOT_PLATE_16X9,
  MASCOT_IDLE_POSTER,
  MASCOT_IDLE_VIDEO,
  MASCOT_PLATE_1X1,
];

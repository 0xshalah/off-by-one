# ROTARY-04 (MISDIAL) mascot assets - provenance

Date: **2026-12-13**
Owner/clearance: the Off by One project owner.

## How the artwork was made

- **Original still:** an original illustration generated with a generative image
  model for Off by One ("Off by One: MISDIAL", model ROTARY-04), then cleaned of
  all text, UI chrome, headers and badges to produce the animation keyframe.
- **Idle animation:** image-to-video generation (Seedance / Omni class tooling)
  seeded from the clean 16:9 hero-right keyframe, i.e. the motion was animated
  from the still, not traced from any existing footage or artwork.
  The handoff kit that delivered these renders labels the tool as "Seedance"
  (its folder is `03-seedance-2.5-prompts-and-workflow`); no exact model version
  is claimed here.
- **Ownership:** the still, the animation and every derivative below are original
  to this project. The project owner has cleared them for the public MIT-licensed
  repository and for the Devpost submission.
- **Third-party marks:** no third-party logos, brand marks, trademarks or
  copyrighted characters are included in any of these files.

## Shipped derivatives

All derivatives live in `public/assets/mascot/`. Sources are files in the local
handoff kit `off-by-one-mascot-misdial-kit/` (gitignored, never committed).

| Shipped file | Source | Transform |
| --- | --- | --- |
| `rotary-04-idle-960.mp4` | kit `Robot_mascot_breathing_at_desk_4d1eeda0.mp4` (1280x720, 24 fps, 5.0 s) | Kit 0.5 s tail-into-head crossfade loop, `scale=960:540` lanczos after xfade, 4.5 s, H.264 High@3.1, CRF 23, no audio, `+faststart`, BT.709 tagged |
| `rotary-04-plate-16x9.webp` | frame 0 of `rotary-04-idle-960.mp4` | Lossless PNG extract of frame 0, WebP q85, 960x540 |
| `rotary-04-idle-960-poster.webp` | same frame 0 of `rotary-04-idle-960.mp4` | Identical encode settings; byte-identical to the plate (same SHA-256) |
| `rotary-04-plate-1x1.webp` | kit `02-web-crops-and-obsidian-plates/mascot-obsidian-seamless-1200.webp` (1200x1200) | Downscale to 640x640 lanczos, WebP q85 |
| `rotary-04-cover-1200x675.webp` | kit `01-master-and-i2v-keyframes/i2v-keyframe-16x9-hero-right-2560x1440.webp` (2560x1440) | Downscale to 1200x675 lanczos, WebP q85 |

The raw 39 MB kit folder is not part of the repository. Every shipped file is
regenerable from it with `scripts/mascot-encode.sh` (run from the repo root),
which contains the exact commands used.

## Measured facts (2026-12-13)

- `rotary-04-idle-960.mp4`: 960x540, 24 fps, 4.500 s, 108 frames, H.264 High@3.1,
  yuv420p, BT.709 primaries/transfer/matrix, no audio stream, `moov` before
  `mdat` (faststart), 294,663 bytes (287.8 KB).
- Frame 0 of that MP4 vs `rotary-04-plate-16x9.webp` /
  `rotary-04-idle-960-poster.webp`: PSNR 48.39 dB, SSIM 0.9937 (yuv444p).
  SSIM 0.999 is not reachable for lossy WebP under the 45 KB budget; the parity
  check passes on the PSNR >= 45 dB criterion.
- `rotary-04-plate-16x9.webp` and `rotary-04-idle-960-poster.webp`:
  32,364 bytes each, identical SHA-256 (`D7713E30...E400DD`).
- Composition: frame 0 is the hero-right framing: columns 0-383 (the left ~40%
  of the 960px width) are empty copy space (luma max <= 37), the subject sits
  right of centre. It is not a centred composition.

## Licences

No separate licence text is attached to these assets. They ship under the
repository's own licence (MIT) as project-owned work.

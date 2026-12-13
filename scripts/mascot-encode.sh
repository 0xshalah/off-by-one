#!/usr/bin/env bash
# ROTARY-04 mascot asset encode (reproducible).
#
# Produces the shipped derivatives in public/assets/mascot/ from the local
# handoff kit at off-by-one-mascot-misdial-kit/ (that folder is gitignored and
# is NOT committed; only these web derivatives are).
#
#   public/assets/mascot/rotary-04-idle-960.mp4            960x540 loop, no audio
#   public/assets/mascot/rotary-04-plate-16x9.webp         frame 0 of that MP4
#   public/assets/mascot/rotary-04-idle-960-poster.webp    same frame (byte-identical)
#   public/assets/mascot/rotary-04-plate-1x1.webp          640x640 obsidian plate
#   public/assets/mascot/rotary-04-cover-1200x675.webp     16:9 campaign cover
#
# Requires ffmpeg/ffprobe 7+ with libx264 and libwebp (built with --enable-libwebp).
# Usage: bash scripts/mascot-encode.sh
# No secrets or network access involved; all inputs are local files.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

KIT="off-by-one-mascot-misdial-kit"
SRC_IDLE="$KIT/Robot_mascot_breathing_at_desk_4d1eeda0.mp4"
SRC_PLATE="$KIT/02-web-crops-and-obsidian-plates/mascot-obsidian-seamless-1200.webp"
SRC_COVER="$KIT/01-master-and-i2v-keyframes/i2v-keyframe-16x9-hero-right-2560x1440.webp"

OUT="public/assets/mascot"
TMP="${TMPDIR:-/tmp}/rotary-04-encode"
mkdir -p "$OUT" "$TMP"

# --- 1) Idle loop -----------------------------------------------------------
# Kit recipe: take the 5.0s 24fps source, crossfade the 0.5s tail into the head
# to get a seamless 4.5s loop. This is the kit's 0.5s crossfade loop filter,
# with scale=960:540:flags=lanczos appended AFTER xfade and BEFORE format=yuv420p.
# setparams/re-encode tags the result BT.709 (primaries, transfer, matrix);
# the filter graph would otherwise inherit the source's sRGB transfer tag.
# -an drops the source AAC track, +faststart puts moov before mdat,
# crf 23 @ preset slow lands at ~288 KB (target <= 320 KB).
FILTER="[0:v]scale='min(1280,iw)':-2:flags=lanczos,fps=24,split[body][tail];\
[body]trim=start=0.5:end=5.0,setpts=PTS-STARTPTS[b];\
[tail]trim=start=0:end=0.5,setpts=PTS-STARTPTS[t];\
[b][t]xfade=transition=fade:duration=0.5:offset=4.0,\
scale=960:540:flags=lanczos,format=yuv420p,\
setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709[out]"

ffmpeg -hide_banner -loglevel warning -y \
  -i "$SRC_IDLE" -an \
  -filter_complex "$FILTER" -map "[out]" \
  -c:v libx264 -preset slow -crf 23 -profile:v high -level:v 3.1 \
  -pix_fmt yuv420p -movflags +faststart \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -metadata:s:v:0 title="ROTARY-04 idle loop" \
  "$OUT/rotary-04-idle-960.mp4"

# --- 2) Frame 0 stills ------------------------------------------------------
# Extract frame 0 from the FINAL mp4 (not the raw source) so the still is
# pixel-identical to the video's first frame, including its BT.709 tagging.
# -fps_mode passthrough keeps ffmpeg from duplicating/dropping frames around
# the select filter; rgb24 makes the PNG a plain 8-bit RGB raster.
ffmpeg -hide_banner -loglevel error -y \
  -i "$OUT/rotary-04-idle-960.mp4" \
  -vf "select=eq(n\,0)" -fps_mode passthrough -frames:v 1 -pix_fmt rgb24 \
  "$TMP/frame0.png"

# Same lossless PNG, same settings, twice: plate and poster come out
# byte-identical (SHA-256 match), ~31.6 KB each (target <= 45 KB).
for name in rotary-04-plate-16x9 rotary-04-idle-960-poster; do
  ffmpeg -hide_banner -loglevel error -y \
    -i "$TMP/frame0.png" \
    -c:v libwebp -quality 85 -compression_level 6 -pix_fmt yuv420p \
    "$OUT/$name.webp"
done

# --- 3) 1:1 obsidian plate --------------------------------------------------
# Square plate that fades into the #111417 page background.
ffmpeg -hide_banner -loglevel error -y \
  -i "$SRC_PLATE" \
  -vf "scale=640:640:flags=lanczos" \
  -c:v libwebp -quality 85 -compression_level 6 -pix_fmt yuv420p \
  "$OUT/rotary-04-plate-1x1.webp"

# --- 4) 16:9 campaign cover -------------------------------------------------
# Same hero-right keyframe used to seed the idle animation, downscaled only.
ffmpeg -hide_banner -loglevel error -y \
  -i "$SRC_COVER" \
  -vf "scale=1200:675:flags=lanczos" \
  -c:v libwebp -quality 85 -compression_level 6 -pix_fmt yuv420p \
  "$OUT/rotary-04-cover-1200x675.webp"

# --- 5) Verification --------------------------------------------------------
# Stream facts: 960x540, 24 fps, 4.5s, h264/yuv420p, BT.709, no audio stream.
ffprobe -v error -show_entries \
  stream=codec_name,codec_type,width,height,pix_fmt,r_frame_rate,duration,nb_frames,color_primaries,color_transfer,color_space \
  -of default=noprint_wrappers=1 "$OUT/rotary-04-idle-960.mp4"

# faststart: "moov" must appear before "mdat" in the byte stream.
ffprobe -v trace -i "$OUT/rotary-04-idle-960.mp4" 2>&1 | grep -m1 "type:'moov'"

# Frame-0 parity: re-extract from the shipped mp4 and compare with the stills.
# Measured 2026-12-13: PSNR 48.39 dB, SSIM 0.9937 (plate and poster identical
# to each other and to each other's numbers). Lossy WebP at q85/<=45 KB cannot
# reach SSIM 0.999 on this footage; parity passes on the PSNR >= 45 dB leg.
ffmpeg -hide_banner -loglevel error -y \
  -i "$OUT/rotary-04-idle-960.mp4" \
  -vf "select=eq(n\,0)" -fps_mode passthrough -frames:v 1 -pix_fmt rgb24 \
  "$TMP/frame0-check.png"
ffmpeg -hide_banner -loglevel info \
  -i "$OUT/rotary-04-plate-16x9.webp" -i "$TMP/frame0-check.png" \
  -filter_complex "[0:v]format=yuv444p[a];[1:v]format=yuv444p[b];[a][b]psnr" \
  -f null - 2>&1 | grep -E "PSNR"
ffmpeg -hide_banner -loglevel info \
  -i "$OUT/rotary-04-plate-16x9.webp" -i "$TMP/frame0-check.png" \
  -filter_complex "[0:v]format=yuv444p[a];[1:v]format=yuv444p[b];[a][b]ssim" \
  -f null - 2>&1 | grep -E "SSIM"

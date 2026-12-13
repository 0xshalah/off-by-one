# ROTARY-04: Series Instrument

Status: placement and motion policy for the Off by One mascot. The mascot is a
printer's mark, not a cast member.

## 1. Role

ROTARY-04 is a series instrument: a colophon, a plate, a printer's mark. It is
not a companion, a guide, or a conversational character. It is never in the call
path, never speaks, and never appears as a participant in the five-call arc.

The instrument is a vintage rotary telephone with amber vacuum-tube eyes, a
kraft archival box marked `Box #04`, and a mechanical flip counter. It is
treated as set dressing: quiet, still, and secondary to the dossier or the
mechanism it sits beside.

## 2. In-product placements

| Surface | Placement | Form |
| --- | --- | --- |
| Landing | Mechanism plate in `ProcessSection.tsx` | Still first. Motion is user initiated and can be paused. |
| Ending dossier | Epilogue colophon in `EndingDossierView.tsx` | 1:1 still, 80 to 96 px, hairline frame. No video. |
| Docs | One text line in the Hard specs rail | Text only. No image on `/docs`. |

Ending colophon captions are status specific and ASCII only:

- `CASE ARCHIVED / ROTARY-04` when the ending was delivered.
- `CASE PROJECTED / ROTARY-04` when a branch is projected but not delivered.
- `ENDING NOT DELIVERED / ROTARY-04` when no ending was delivered.

The colophon renders only in the ready case view. It is absent from the loading,
no-key, error, and incomplete states.

## 3. Non-placements

ROTARY-04 does not appear in:

- the hero;
- the chapter atlas;
- `/call` while a call is active;
- `/judge`;
- the demo video.

These surfaces carry the product's own voice and evidence. The instrument would
compete with them, so it stays out.

## 4. Asset map

Assets live in `public/assets/mascot/`. The still-first component and the asset
manifest live in `src/components/mascot/`. `mascot-assets.ts` is the source of
truth for runtime paths. The stage requests only these files.

| Role | Runtime file | Size | Dimensions |
| --- | --- | --- | --- |
| Landing plate, 16:9 still | `rotary-04-plate-16x9.webp` | 32 KB | 960 by 540 |
| Idle poster frame | `rotary-04-idle-960-poster.webp` | 32 KB | 960 by 540 |
| Silent idle loop, 4.5 s, no audio | `rotary-04-idle-960.mp4` | 288 KB | 960 by 540 |
| Ending colophon, 1:1 still | `rotary-04-plate-1x1.webp` | 36 KB | 640 by 640 |
| Social cover, metadata only | `rotary-04-cover-1200x675.webp` | 47 KB | 1200 by 675 |

The social cover is not mounted by the stage. The 16:9 plate is the always
present fallback for the plate variant. The 1:1 plate is never paired with
video.

The full resolution masters and the alpha vignette stay in the source kit and
are not shipped to the browser.

Provenance and license notes: [PROVENANCE.md](../public/assets/mascot/PROVENANCE.md).

## 5. Motion policy

- User initiated only. No autoplay on any surface.
- A visible pause control whenever motion runs.
- `prefers-reduced-motion: reduce` keeps the still. No video element mounts.
- Save-Data keeps the still. No video is fetched.
- At most one video on the page. The only motion asset is the 4.5 second silent
  idle loop.
- The ending colophon is always `motion="none"`.
- No audio. The instrument has no voice track.

The still is the default. Motion is an enhancement, never the baseline.

## 6. Naming

- In UI copy, captions, alt text, and code: `ROTARY-04`.
- `MISDIAL` belongs to the kit and campaign material only. It is the working
  name of the asset pack, not a product label.

Use ASCII hyphens only. No em dashes or en dashes in copy, captions, or code.

# Task

Status: done
Model: sonnet
Id: UX-combined-lane-heights-headers
Release: 1.6.8
Lane: A
Size: small
Depends: none
Owns: Combined timeline lane heights + header column (TimelineView draw for Combined, embedded Arrangement header styles), styles.css
Must-not-touch: timeline data model, native/, export, project format

## Why
Manager review 03:06 PT of planning/reports/fidelity/combined.png (10:57Z) vs CombinedV5.png: rulers on top, studio picker, Export, preview size and lane names are fine now. Two gaps remain â€” finish both in this session, no follow-up file; read big files with Grep + offset/limit.

## Checkpoints
1. Video lane heights: Main (filmstrip) >= 34 px with thumbnails visible like the Music/Video timelines, B-roll ~28 px, Titles / Captions 22 px; group label rows ("Panels (1)", "Titles / Captions (2)") become the 14 px divider style used in Video (no overlap with lane names â€” today "Main" is drawn under the group row).
2. Music lane headers in Combined use the SAME single header style as the video lanes: colour band, name, sub-line (Audio / Bus / stem), M / S on the same line; no second M S R row and no dB in the header (dB is in the mixer drawer). Header height follows Height S/M/L.
3. Shot at 1440x900, recompose planning/reports/fidelity/combined.png (app left, CombinedV5.png right), gate checklist, typecheck, full npm test, build, git add -f planning files.

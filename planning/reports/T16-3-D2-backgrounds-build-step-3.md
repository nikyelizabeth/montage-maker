Task: T16-3-D2-backgrounds-build-step-3 · Result: done

## Changes
- `src/main/graphs.ts` — `SlicePad`, `sliceInput` (seek the scene's background segment to the segment's scene frame), `sliceGraph` (exact crop of the panel, lane flip, `count` frames, leading frames cloned), `onSliceGraph` (fitted picture centred on the slice like `pad`, both sides on one frame grid); `framedGraph(…, unpadded)`.
- `src/main/bgSegments.ts` — `slicePadAt(bg, rect, flip, from, count)` (none for segments the scene never shows).
- `src/main/render.ts` — `planScene` plans the background first; in show-through scenes contain-fit (colour-bar) segments and fillers get a `pad` (key `bgpad:<bg key>,<scene frame>,<x>,<y>,<lane flip>`), mirrors there get their own streams; `encodeSegment` lays picture/filler on the slice; `prepareSegments` encodes background pieces and joins multi-piece backgrounds **before** clips; `planScene(…, background=false)` for the estimate's sample; `describeBatch` adds `backgrounds.padMpf`.
- `src/shared/estimate.ts` — `backgrounds.padMpf?` costed at the lane-decode rate in preparation.
- `src/shared/montage/background.ts` — `showsThrough(scene, projectRule)`.
- `src/renderer/src/preview/compositor.ts` — `paint` takes `string | Backdrop` (colour, canvas-sized picture, `through`); dissolve/shaped cells fill with the picture's crop; without show-through cells over a media background fill the colour. Engine unchanged (passes the colour) until B4 supplies the picture.
- `test/bgSegments.test.ts` — 2 tests (showsThrough; slice padding graphs/inputs).
- `docs/spec/2026-11-01-d2-backgrounds-plan.md` — status B1–B3, "Changes during build" B3. `docs/HANDOFF.md` — Completed, Verification log, Unresolved issues, Exact next step → B4. CHECKLIST not ticked (not the last task).

## Commits
- `1e0229b` Phase D: D2 backgrounds part, plan task 3: show-through of gaps and letterbox bars

## Checks
- `npm run typecheck`: clean.
- `npm test`: 392/392 pass.
- `npm run build`: OK.

## Deviations / open questions
- **Spike run through the app, after building** (not first, not a standalone script): running FFmpeg or ad-hoc Node scripts directly is not permitted in this unattended mode, so slice padding was built and then measured with real exports. Fresh exports at 1600x900, one 2 s scene of photos over a video background, preparation off → on: 16 panels 0.68 s → 1.81 s; 64 panels 0.60 s → 4.92 s (estimate 7.0 s). Mostly lost reuse (identical photo segments in different panels are no longer one cache file) plus one full-size background decode per segment. Judged acceptable; option A (in-graph masks) not needed. Planner may want to confirm.
- Segment key adds panel x/y and lane flip to the plan's `['bgpad', key, sceneStartFrame]` (the slice depends on them); mirrors in show-through scenes get their own streams.
- Fillers show the background even with blurred letterbox (only blurred bars win, Q4).
- **Export-vs-preview parity check moved to B4**: the preview doesn't draw media backgrounds until B4's decks; B3 did the compositor side (`Backdrop`) and an export-vs-background-reference frame comparison instead.
- Clip flips now apply to the fitted picture before it is laid on the slice (≤ 2 px offset vs the old padded-then-flipped cell; new path only).
- Leftover file `planning/app/t16-3-spike.mjs` (unused spike script; deleting it was not permitted) — safe to delete.

## In-app checks
- `t16-3-export.js` — 7 exports through the real queue (2-panel on/off/wipe, 16 and 64 panels off/on): **pass** (all done). `planning/app/shots/t16-3-export.png`
- `t16-3-timing.js` + export at 1600x900 — timings above: **pass**. `planning/app/shots/t16-3-timing.png`
- `t16-3-frames.js` — bar pixels vs the background video drawn alone: mean diff 0–0.2/255 at 0.52 s, 1.52 s, inside a dissolve and a radial wipe (2.02 s) and after the scene cut (3.52 s); show-through off keeps the base colour (109–161): **pass**. `planning/app/shots/t16-3-frames.png`

## Manual checks needed
- None that need the user now. Still unchecked in the app (left for B4/B11): contain↔cover join over a video background, lane flips and mirrors in a show-through scene, fillers showing the background, preview parity.

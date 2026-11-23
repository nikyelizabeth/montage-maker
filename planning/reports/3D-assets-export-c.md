# 3D-assets-export-c — report

Agent: Claude
Result: partial (export feed done; import call site follows in 2150a12d)

## What / why
Checkpoint 1 (export feed): a layer with `threeD` now reaches the running export.
- `src/shared/montage/layers.ts`: `placeLayers` no longer drops a layer that has `threeD` but no media/shape/preset.
- `src/main/overlay3d.ts` (new, no image-worker import so it is testable): `threeDInputArgs`, `threeDSteps`, `threeDFrames` (async generator over the shared `feedFrames`, same bytes as the preview's `renderFeedFrame`; cancel ends it without a partial frame), refusal messages.
- `src/main/overlays.ts`: `layerInput` builds a chain whose input is `-f rawvideo -pix_fmt rgba -s WxH -framerate F -i pipe:0` (box size, then the usual rotate/cut/key/mask/opacity/fade steps); `OverlayPlan.pipe` = factory for a fresh frame sequence per FFmpeg run. More than one 3D layer in a plan is refused with a message (one stdin per run), not dropped.
- `src/main/burnInExport.ts`, `src/main/visualModExport.ts`: the plan wrappers pass `pipe` through.
- `src/main/render.ts`: the three compose/encode sites that use overlays pass `input: overlays.pipe?.()`; `ff()` refuses an `input` when the destination is a sealed (protected) output, because that FFmpeg has no stdin.

Design decision (no senior-engineer consult; manager decision already fixed the options): stdin pipe, frames made in memory, never a file in `work`. Protected sealed destination: refused with `THREE_D_SEALED_REFUSED` rather than writing plain frames. Not reviewed by an agent; flag for the stage QA.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/scene3d-export-pipe.test.ts`: 4/4 pass (placement without media; pipe frames == shared feed bytes, count and size; cancel gives no partial frame; real FFmpeg run: 6 frames of the right size, layer pixels drawn only inside its box, aborted run leaves no extra files in the work folder).
- scene3d-export, -feed, -main, scene3dProject: 25/25 pass together with the new file. layers, overlays, overlayMerge, pictureOutputOverlays: 30/30 pass.
- `npm run docs:map`: regenerated (3100 files).

## Not done
- Checkpoint 2 (import staging call site in the media-import flow, notes shown to the user, protected-project fixture test) → queue file `2150a12d-3D-assets-export-d.md`.
- Sealed (protected) destinations refuse 3D layers; a later task could feed them through sealed scratch.
- Full `npm test` not run (not the last commit of the stage).

Deviations: touched `src/shared/montage/layers.ts` and `burnInExport.ts`/`visualModExport.ts` (outside the listed Owns; Overlap-ok: yes) because the plan wrappers and placement would otherwise drop the 3D layer.

# 3D-assets-export-b

Agent: Claude
Result: partial (wiring into overlays.ts/render.ts queued as 3D-assets-export-c, file planning/queue/2150a12c-3D-assets-export-c.md)

## What
- `src/main/scene3dImport.ts`: `stageModelImport(modelPath, siblings)` reads bytes only through `mediaStat` + `protectedBuffer` (protected) or `readFile` (plain), serves only user-selected siblings inside the model's folder (protected models: embedded data only), size-limited; two-pass import because the importer's `decodeImage` is sync and sharp is async. `decodeImageSharp` decodes PNG/JPEG under `IMPORT_LIMITS.maxImageBytes` and `SCENE3D_LIMITS.maxTextureDim` (null for others/oversize dims).
- `src/shared/scene3d/frameFeed.ts`: `renderFeedFrame` / `feedFrames`, the one function preview and export call (blur via `renderMotionBlur`, off via `renderCpu`), cancel returns null / ends the feed with no partial frame.
- Tests: `test/scene3d-export-main.test.ts` (5), `test/scene3d-export-feed.test.ts` (4).

## Tests (real output)
`node --import ./test/ts-hooks.mjs --test test/scene3d-export-feed.test.ts test/scene3d-export-main.test.ts test/scene3d-import.test.ts test/scene3d-export.test.ts test/scene3d-extrude.test.ts` -> tests 32, pass 32, fail 0. `npm run typecheck` clean. `npm run docs:map` regenerated.

## Not done
- Hook in `render.ts`/`overlays.ts` that pipes `feedFrames` into FFmpeg, and the call site that stores the staged model as project media + `overlay.threeD`. Reason: overlay inputs are file-based; a 3D layer needs a pipe or sealed-scratch input, and protected-derived frames must never be a plain file in `work`. That is a design choice for the follow-up (senior-engineer once), not a quick edit to a 3300-line file.
- Deviation: frameFeed.ts is in `src/shared/scene3d/` (outside the Owns list's `import/` subfolder) so preview can share it.
- Full `npm test`/build not run (task not the last of the stage).

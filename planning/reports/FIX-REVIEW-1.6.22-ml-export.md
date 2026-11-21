# FIX-REVIEW-1.6.22-ml-export

Agent: Claude
Result: partial (polygon/Bezier export done; keyframed values and rounded-panel masks follow in 0900z1c-FIX-REVIEW-1.6.22-ml-keyframed)

## What / why
Polygon and Bezier vector masks showed in the preview but were dropped in export (review finding). They are now exported: the same `drawMaskGray` coverage as the preview is written once as a grey PNG (geometry only, never media) and multiplied into the picture's alpha with `movie` + `alphaextract` + `blend=multiply` + `alphamerge` (`ffDrawnMaskSteps`), so a keyed alpha is kept.

Applied in all three builders:
- Clip segment: `src/main/render.ts` (`maskFx(w,h)`, unique pad per call so the blur-letterbox double call is safe).
- Overlay layer and adjustment layer: `src/main/overlays.ts` (`layerInput`, `adjustmentInput`, `keyMaskSteps(l, drawn)`).
- Panel: `src/main/sceneGraph.ts` (`panelAlpha(lane, r)`, `SceneGraphPlan.maskFiles`, PNG drawn in `laneFilesFor`; pads renamed per scene by extending the existing regex with `mk\d+[a-e]`).
- Shared: `src/shared/montage/maskOps.ts` (`ffDrawnMaskSteps`, `drawnMaskSize` cap 1280 px, `drawnMaskKey`, `masksNeedDrawn`); `maskExportGaps().shape` is now always false, so the Inspector and export no longer show the shape notice (helpers and text kept).
- New `src/main/maskPng.ts` (`ensureMaskPng`, `drawnMaskSteps`). Deviation: this file is outside the task's `Owns`; needed because `overlays.ts` cannot be loaded under `node:test` (it pulls the Electron image worker).
- Help: `docs/help/video/masks.md`, `docs/help/video/README.md`; `npm run docs:map` run.

## Tests (real output)
- `npm run typecheck`: clean (no output after the tsc line).
- `node --import ./test/ts-hooks.mjs --test test/masks.test.ts test/lumaKey.test.ts test/blendOps.test.ts test/layers.test.ts`: tests 46, pass 46, fail 0.
- `test/sceneGolden.test.ts test/hdrExport.test.ts test/panelEdges.test.ts test/panelStacking.test.ts`: tests 21, pass 21, fail 0 (SDR scene graphs still match the golden).
- New tests: panel polygon mask yields alphamerge (and throws without a drawn file); clip/overlay/adjustment helper writes a 1-channel PNG and reuses it; real FFmpeg smoke: a drawn triangle gives alpha 0 at the corner and 255 inside; notices no longer fire for polygon masks and still fire for keyframed values.
- Not run: full `npm test` / build (this is not the last commit of a stage), in-app harness export with a polygon mask on a real clip.

## Limits (stated, not hidden)
- Clip / overlay / adjustment wiring is covered by the shared helper test and typecheck, not by executing `layersPlan` / the clip encode: `overlays.ts` and `render.ts` are not loadable under node:test. A real export with a polygon mask on each is still unverified.
- Keyframed mask values: still held at stored values (notice kept). Exact sampling per slice is not possible, so this stays in the follow-up.
- Panel with rounded corners/border: its vector mask is not applied in export (pre-existing, also for rect/ellipse); documented on the help page; follow-up.
- Mask PNG is drawn at most 1280 px on its longest side and scaled; very soft edges at 4K can differ by a few levels from the preview.

## Follow-up
`planning/queue/0900z1c-FIX-REVIEW-1.6.22-ml-keyframed.md` (keyframed values + rounded-panel masks).

## Manager: delete
none

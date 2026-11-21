# FIX-QA-1.6.21-health

Agent: Claude
Result: done

## What / why
`npm run health:check` failed in QA-1.6.21 with 6 regressions from the 1.6.22 LAY merges. All fixed by refactoring; the baseline was not touched.

- Cycle: `src/shared/montage/blendOps.ts` imported `BlendMode` from `model.ts`, which put it in the existing `src/shared` SCC. `BlendMode` is now defined in `blendOps.ts` (no imports, a leaf) and `model.ts` re-exports it (`import type` + `export type`), so every existing importer keeps working.
- `src/main/overlays.ts::layerInput` split into `adjustmentInput`, `keyMaskSteps` (the duplicated key+mask steps), `stillSteps`, `movingSteps`. Same filter steps in the same order.
- `src/renderer/src/preview/engine.ts`: `drawLayers` split into `drawAdjustmentLayer`, `layerSource`, `keyMaskedSource`, `paintLayer` (+ `scratchCanvas`, `clipToLayerScope`); `paintShot` uses module-level `primaryMaskFx` and `scratchCanvas`. Early-continue / exact-flag semantics kept (`skip` / `inexact`).
- `ColourMatchEditor.tsx::runMatch`: the "others" branch moved to `matchOthersToFocus`, which returns the note text.
- `LayersPanel.tsx::LayerInspector`: scope option building moved to `layerScopeOptions`; the repeated clip/scene/montage ternary is one `scopeWord`.

## Evidence
- `npm run health:check`: "11 cycles (baseline 11), 2 boundary violations (baseline 2), 52 high-complexity functions (baseline 56) ... Health check OK: no new serious regression".
- `npm run typecheck`: clean.
- 12 test files (overlays, overlayMerge, layers, layerTrack, adjustmentLayers, blendOps, lumaKey, masks, shotMatch, colourMatch, colourParity, bgLayers): tests 92, pass 92, fail 0. These include preview/export agreement (colourParity, layers FFmpeg alpha parity, blendOps COMPOSITE/FF_BLEND).
- `npm run docs:map` regenerated MAP.md (it was stale).
- Full `npm test` not run for this task (no CSS/tokens change; checks kept minimal per owner rule).
- No in-app harness run: no visible UI change; `drawLayers`/`paintShot` covered only by unit and parity tests, not a live-canvas check.

## Follow-ups
None.

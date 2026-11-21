# FIX-REVIEW-1.6.22-ml-keyframed
Agent: Claude
Result: partial

## Done (CP1)
- `src/main/sceneGraph.ts`: new `keyMaskFx` helper (luma key + rect/ellipse geq or drawn polygon/Bezier steps); `panelAlpha` uses it. The rounded/bordered-panel branch used to apply only the luma key; it now takes the key+mask picture's alpha, multiplies it into the corner mask (`blend=all_mode=multiply`, 10-bit aware) and alphamerges, so vector masks and the key are kept with rounded corners.
- `test/masks.test.ts`: graph test (rect + polygon on a rounded panel) and a real-FFmpeg smoke (rounded corner and outside-polygon transparent, inside opaque).
- Tests: `npm run typecheck` clean; `masks lumaKey blendOps layers panelEdges` 57 pass / 0 fail before adding the smoke; `masks.test.ts` 20 pass / 0 fail after.

## Not done (CP2)
Keyframed mask export (per-frame PNG sequence + frame-compare against `samplePrimaryMask`); `MASK_EXPORT_NOTICE_KEYFRAMED` therefore stays. Follow-up: `planning/queue/0900z1d-FIX-REVIEW-1.6.22-ml-keyframed-export.md`. `docs:map` not run (no new exports).

Codex decision: split CP2 into its own task, as it touches render.ts/overlays.ts/maskPng for four host types.

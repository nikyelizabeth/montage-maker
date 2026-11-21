# FIX-REVIEW-1.6.22-ml

Agent: Claude
Result: partial (interim guard shipped; real polygon/Bezier + keyframed-mask export deferred)

## What / why
REVIEW-1.6.22 H1: polygon/Bezier masks and keyframed mask values show in the preview but are not in the exported video.
The task allows the mandatory interim guard when full export does not fit. Full export needs an extra alphamerge input in three different filter-graph builders (clip segments in `render.ts`, overlays/adjustment in `overlays.ts`, panels in `sceneGraph.ts`) and per-segment keyframe sampling; that is a separate, larger change. Decision (safest option): ship the guard now, never silent.

## Changes (touched modules: shared/montage/maskOps, main/render, renderer ui/MaskFields)
- `src/shared/montage/maskOps.ts`: `maskExportGaps`, `arrangementMaskExportNotices`, `MASK_EXPORT_NOTICE_SHAPE`, `MASK_EXPORT_NOTICE_KEYFRAMED`.
- `src/main/render.ts`: export emits each notice through `hooks.onWarning` (user-visible warning) before rendering.
- `src/renderer/src/ui/MaskFields.tsx`: shared `Notice` (warn) shows the same text while a polygon/Bezier mask or mask keyframes are present; new optional `kf` prop, passed from `ClipInspector.tsx`, `PanelVisibility.tsx`, `LayersPanel.tsx` (one-line prop passes, outside Owns, no behaviour change).
- `docs/help/video/masks.md` + `README.md`: state what export does. `docs/MAP.md` regenerated.
- `test/masks.test.ts`: two tests (polygon on clip / panel / layer yields the shape notice, static rect yields none; keyframed mask yields the keyframed notice).

## Tests
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `node --import ./test/ts-hooks.mjs --test test/masks.test.ts test/lumaKey.test.ts test/blendOps.test.ts test/layers.test.ts`: tests 42, pass 42, fail 0.
- `npm run docs:map:check` was stale before; `npm run docs:map` regenerated it (2754 files). Not re-checked after regeneration.
- Not run: full `npm test`, in-app harness check of the Notice (not seen rendered).

## Not done (checkpoint status)
- CP1 partly: the test proves the documented warning is emitted, not an actual mask step in the filter plan.
- CP2: UI notice text pinned at the helper level; the rendered Notice itself is untested.
- Real export of polygon/Bezier via `drawMaskGray` PNG + `alphamerge`, and per-segment keyframe sampling: follow-up task below.

## Follow-ups
- `planning/queue/0900z1b-FIX-REVIEW-1.6.22-ml-export.md` (export polygon/Bezier via drawMaskGray + alphamerge in render.ts, overlays.ts, sceneGraph.ts; keyframed masks per segment).

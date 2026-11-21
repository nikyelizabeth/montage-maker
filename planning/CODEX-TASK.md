## STATE (updated 2026-11-21 by Claude)
Last commit: (this commit) FIX-REVIEW-1.6.22-ml interim guard
Done: interim guard (export warning + Inspector Notice + help + tests); export of polygon/Bezier/keyframed masks deferred to 0900z1b
Next action: none (follow-up 0900z1b queued)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-REVIEW-1.6.22-ml
Release: 1.6.22
Lane: A
Model: sonnet
Agents: claude
Size: medium
Depends: REVIEW-1.6.22
Owns: src/main/render.ts, src/main/overlays.ts, src/main/sceneGraph.ts, src/shared/montage/maskOps.ts, src/renderer/src/ui/MaskFields.tsx, test/masks.test.ts, docs/help (masks page), planning/reports/FIX-REVIEW-1.6.22-ml.md
Must-not-touch: stable checkout/data; runner/release scripts; GPU compositor
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/masks.test.ts test/lumaKey.test.ts test/blendOps.test.ts test/layers.test.ts
Patent: none

# Goal
Close the REVIEW-1.6.22 HIGH finding H1: vector masks that the preview draws are silently dropped by the export.
Export only applies rect/ellipse masks with static parameters (`masksGeQCapable` in `src/shared/montage/maskOps.ts`; used at `src/main/render.ts:551`, `src/main/overlays.ts:331,357`, `src/main/sceneGraph.ts:76`). Polygon and Bezier masks, and keyframed mask parameters (`maskX..maskOpacity`, resolved only in `src/renderer/src/preview/engine.ts`), show in the preview but do not appear in the exported video.

# Manager decisions (made in review; do not re-litigate)
- Safest option first: make preview and export agree. Prefer implementing export for polygon/Bezier via the shared `drawMaskGray` coverage map written to a temp PNG in the render work dir and applied with `alphamerge` (coverage map is derived from mask geometry only, never from media, so protected media rules are not touched).
- Keyframed masks: export per-segment static masks only if the keyframe sampling is exact for the segment; otherwise the UI must say export holds the mask at its first-frame values, and a test pins that message. Do not ship a state where preview and export differ without a visible notice.
- If full export support does not fit this task, the interim guard is mandatory: MaskFields shows a short warning (shared Notice component) when a polygon/Bezier/keyframed mask is present, and the export plan logs a user-visible warning. Never silently skip.
- Rect/ellipse static masks (already exported) stay unchanged.

# Checkpoints
1. Done when: a test builds the export filter plan for a clip, an overlay and an adjustment layer carrying a polygon mask and proves the plan contains the mask step (or the documented warning is emitted) instead of `''`.
2. Done when: a test with a keyframed rect mask proves export either samples the keyframes or the UI notice text is rendered; typecheck + the listed tests pass.
3. Done when: help page for masks states what export does; MAP check run; report written.

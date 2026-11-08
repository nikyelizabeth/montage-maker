Task: K1a-keyframes-core · Result: done

Changes:
- `src/shared/montage/keyframes.ts` (new): pure module. Keyframe `{t, v, e}` per property; easings linear / in / out / inOut / hold / bezier (4 numbers, bisection solver); `sampleKeys` / `sampleProp` (clamped at both ends, empty = static fallback); `cleanKeys` / `cleanKeyframeMap` (sort, merge equal times, clamp, cap 200 keys); `shiftKeyframes` (trim/split); `findKfHolder`; `normalizeKeyframes` (load repair). Properties: x, y, scale, rotation, opacity, cropX/Y/W/H, volume, fx, allowed per kind (clip, panel, layer, text, music).
- `model.ts`: optional `kf` on ClipInstance, ScenePanel, Layer, TextScript, MusicClip. Times are seconds from the item's start, so moving keeps them.
- `edit.ts`: clip clone/duplicate copies `kf`; `trimClipStart` and `splitClip` shift keyframes so the animation stays on the picture.
- `migrate.ts`: `normalizeKeyframes` in the load chain. Old projects have no `kf` and load unchanged; damaged data is repaired.
- `oplayer/defs.ts`: ops `keyframe.add/set/remove/move` (assistant-usable, closed schema; value clamped to the property range; refuses locked texts/overlays, app-owned scenes, unknown items, disallowed properties, duplicate times). A batch is one undo step.
- `test/keyframes.test.ts` (new, 8 tests).
- `planning/queue/3098-prep-1.6.3.md`: release note added.

Commits: c9611a7 Keyframes: core model, interpolation and ops

Checks: `npm run typecheck` clean. `test/keyframes.test.ts` 8/8 pass. Neighbouring `oplayer`, `edit`, `migration`, `assistant` tests: 62/62 pass. Full `npm test` and build not run (not the last commit of the release; CLAUDE.md minimal checks).

Agent findings: none consulted.

Deviations / open questions:
- Background layers have no ids (they are rules inside `effects`), so they are not keyframe targets yet. Needs a decision on addressing (scope + index) before K1b/K2.
- Preview reading the shared module: not done (left to K1b, as the task allowed).
- Trimming through a non-linear segment keeps later keys exact; the cut segment's easing curve is approximated (boundary key reuses that segment's easing).
- Regenerating an arrangement from the recipe drops keyframes on regenerated clips (same as other per-clip edits).
- `keyframe.remove` is declared non-destructive (undoable, small).
- Old-fixture test builds an old-shape project in code; there is no stored fixture file.

In-app checks: none (no UI in this task).

Manual checks needed: none.

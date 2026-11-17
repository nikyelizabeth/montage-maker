# 4845-TL-frame-consumers (1.8.1)

Agent: Claude (model claude-haiku-5-5) | Result: partial | Lane A, branch develop

## Journey status
Unchanged for J1/J2/J3/J6/J7 (no UI touched). J4 (multicam/timeline editing) not advanced by a visible change: the edit rounding is internal, and no harness screenshot was taken because no UI behaviour changed.

## Checkpoint 1: audit (done)
Read: docs/spec/2026-11-04-timing-model.md (migration list, sections 1 and 2), planning/roadmap/drafts/1.8.1/SHARED-ACCEPTANCE-1.8.1.md, 4844 commit 4d5ca7306 (fpsRational via `fpsToRational`, `timebase.ts`).

Missing behaviour (in scope for this task):
- `src/shared/montage/edit.ts`: every edit rounded in float (`Math.round(x * fps) / fps`) and used `1 / fps`. At 29.97 the float grid `k / 29.97` differs from the exact `k * 1001 / 30000`.
- `src/renderer/src/preview/engine.ts`: `Math.floor(t * fps + 1e-6)` frame index, `laneFrameTime`, `seek`/step (`n / fps`), decoder drift terms `0.5 / fps`.
- `src/renderer/src/preview/decoders.ts`: `tol = 1 / fps`, `Math.abs(drift) > 0.5 / fps`.
- `src/renderer/src/preview/backgrounds.ts`, `monitorPainter.ts`: `0.5 / fps`, `1 / fps` terms.
- `src/shared/parts.ts` `partSamples`: `Math.round(((f - from) * rate) / fps)`. Note: `framesToSamples` uses ceil, not round, so switching to it changes sample boundaries and needs preview/export parity evidence first (not done).
- `src/shared/timeline.ts`: not audited in this session (time spent on edit.ts first); still open.

Regression-only (keep): estimates, GIF/WebP delays, `exportFormats.ts`, `outputLimits.ts`, `estimate.ts`, `animatedWebp.ts`, `layers.ts`/`background.ts`/`bgBand.ts`/`effects.ts` (listed in the spec, not in this slice).

Relevant existing tests: `test/edit.test.ts`, `test/clipSpeed.test.ts`, `test/ripple.test.ts`, `test/clipGestures.test.ts`, `test/keyframes.test.ts`, `test/scenes.test.ts`, `test/parts.test.ts`, `test/timebase.test.ts`, `test/oplayer.test.ts`, `test/oplayerStore.test.ts`, `test/fpsRational.test.ts`.

## Checkpoint 2a: montage/edit.ts on the rational frame grid (done, committed)
Commit: 017d445a4 `1.8.1 TL: 4845-TL-frame-consumers cp2a ...`
- Added `frameGrid`, `frameLen`, `toFrame`, `onGrid` (module-private) built from `fpsToRational` / `FPS` in `src/shared/music/timebase.ts`.
- All ~25 rounding sites in `edit.ts` now snap to the grid; signatures and callers are unchanged (still take the `fps` number).
- New test `test/editFrameGrid.test.ts`: 1000 repeated extends at 29.97 keep whole frames exactly; 400 repeated trims keep whole frames; a split at 37.4 frames gives 37 + 63 frames with no gap.
- Spec `docs/spec/2026-11-04-timing-model.md` updated (adopted section); `docs/MAP.md` regenerated.

Test output (actual):
```
node --import ./test/ts-hooks.mjs --test test/editFrameGrid.test.ts test/edit.test.ts test/clipSpeed.test.ts test/ripple.test.ts test/clipGestures.test.ts
tests 31  pass 31  fail 0
```
Also the 11 montage files importing edit.ts (background, effects, keyframes, locate, panelDrop, previewHit, scenes, overlays, titles, scopeLabels, text): `tests 79  pass 79  fail 0`.
`npm run typecheck`: clean (tsc --noEmit, no output).
`npm run docs:map` then `npm run docs:map:check`: "docs/MAP.md is current."

Not run: full `npm test` and `npm run build` (required only before the LAST commit of the task; this task is partial). No native checks (no native code touched). No in-app harness (no UI behaviour changed).

## Not done (remainder, see planning/queue/4845b-TL-frame-consumers-preview-parts.md)
- Checkpoint 2 remaining: `preview/engine.ts`, `preview/decoders.ts`, `preview/backgrounds.ts`, `preview/monitorPainter.ts` frame index and drift on the grid; `parts.ts` partSamples; `timeline.ts` audit; Combined master/device-loss fallback check; ARCH-3 Preview/export frame and audio boundary comparisons (needs harness and decoded export evidence, not run here).
- Checkpoint 3: final full npm test + npm run build, qa-engineer at stage end, HANDOFF/CHECKLIST update.

## Decisions (Codex/Claude decision)
- Kept `partSamples` rounding unchanged for now: switching to `framesToSamples` (ceil) would move export audio boundaries by up to one sample without parity evidence; the safest option is to measure first.
- Kept the `fps` number and `render.fps` callers unchanged; the rational is derived internally from `fps` each call (no migration of stored data).

## Deviations
- Task said Size small; checkpoint 2 is larger than one session and was split (2a done, rest in 4845b).

Agent: claude

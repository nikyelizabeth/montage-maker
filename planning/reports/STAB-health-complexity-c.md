# STAB-health-complexity-c

Agent: Claude
Result: partial

## What / why
Behaviour-preserving extraction to lower complexity of `renderBatch` and `SplitView`.

- `src/main/render.ts`: new `addStageMs(stats, stage, ms, add?)` replaces four direct `if (stats) stats.ms.X = ...` blocks in `renderBatch`; new `probeDirectClip(conditions, probe)` replaces the `mayDirect ? directClipOf(...) : null` choice. Commit 29b5f3825.
- `SplitView.tsx`: side-panel bodies for markers / ranges / "only part of the file" and the position strip became `SplitMarkersBody`, `SplitRangesBody`, `SplitWithinFields`, `SplitStrip`; the now-unused `pct` removed from `SplitView`.

## Tests
- `npm run typecheck`: clean (after each checkpoint).
- Render tests (renderDirectPath, renderComplexityHelpers, renderPictureStream, renderSharedCompose, renderPlan): 21 tests, 21 pass, 0 fail (includes single-pass vs picture-stream parity and shared-compose parity).
- `npm run health:check`: "Health check OK: no new serious regression"; 50 high-complexity functions (baseline 56), 11 cycles, 2 boundary violations unchanged.
- Full `npm test`: 6952 tests, 6940 pass, 0 fail, 12 skipped.

## Before / after
The health tools print only totals, not per-function numbers, so exact before/after for `renderBatch` and `SplitView` was not measured; the repo-wide count stayed 50 high-complexity functions. Estimated effect: renderBatch about -5 branches (still far above 40, because most of its branches sit in its `sceneCount === 1` / compose / deliver blocks that close over ~30 mutable locals); SplitView about -12.

## Not done
- renderBatch is still well above 40. Further reduction needs extracting the `sceneCount === 1` and multi-scene compose branches, which share mutable closure state (`setPhase`, `report`, `laneMs`, `usedEnc`, `sharedDone`, `versionPass`); that is a larger refactor and was not attempted without a context object design (senior-engineer review advised).
- No in-app harness check (no visual change intended; markup moved verbatim).

## Follow-ups
Suggest a task that first introduces a `RenderRunCtx` state object for renderBatch, then moves the compose/deliver branches out.

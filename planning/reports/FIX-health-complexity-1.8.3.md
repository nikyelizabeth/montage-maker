# FIX-health-complexity-1.8.3
Agent: Claude
Result: done

## What
Behaviour-preserving splits so `npm run health:check` passes without `--update`:
- `src/shared/scene3d/validate.ts`: `validateScene` split into `checkMeshes`, `checkLayerMaterial`, `checkLayers`, `checkCamera`, `checkLights` (same error order and wording).
- `src/shared/documents/ops.ts`: `applyMindMapOp` uses a new `mindMapBoard(block, id)` helper instead of 7 copies of the board/document lookup.
- `src/shared/scene3d/cpu/rasterize.ts`: world-triangle gathering extracted from `renderCpu` into `gatherWorldTris`.

## Evidence
- `npm run typecheck`: clean.
- `npm run health:check`: "Health check OK: no new serious regression" (high-complexity functions 50, baseline 56; 11 cycles, 2 boundary violations, duplication 0.91% vs 0.77% baseline, historical debt only). Baseline and thresholds untouched.
- Tests (scene3d, scene3dProject, boardStoryboardOps, documentScriptMathMaps, documentWorkspace, documentGraphVersions, documentPdf, documentChord): 62 pass, 0 fail. CPU frame sha unchanged (`d2da14c8a421a7c8`).
- No UI or command changes, so the qaUi suite was not run.

## Follow-ups
None. Deviation: docs/HEALTH.md baseline not updated (not needed; check passes).

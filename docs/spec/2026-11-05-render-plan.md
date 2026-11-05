# Render plan (IR), Stage A (SA2)

Code: `src/shared/vor/plan.ts` (types, builder, preflight, manifest), `src/main/renderPlan.ts` (adapter from the export planner), `exportScenePlans` in `src/main/render.ts` (read-only; `planScene`, `Segment`, `LanePlan`, `ScenePlan` are now exported, nothing else in render.ts changed). Tests: `test/renderPlan.test.ts`, `test/renderPlanScenes.test.ts`.

Stage A changes no render output: the export does not read the plan. The plan describes it.

## What a plan holds
- `RenderPlan`: canvas, rational frame rate, output `PictureFormat`, `stages[]`.
- `PlanStage` (one per distinct segment cache key, transition, background, scene composite): size, frames, `input`/`output` `PictureFormat` (bit depth, chroma, transfer, primaries, range, alpha), rate, `ops[]` (registered operation id + version + params + capability per backend + out-of-core class + halo), summed `haloPx`, `roi`, optional `tiling`, per-backend `capability` (worst level across the ops), `unregistered` (anything the planner does that the registry does not know).
- Rates are rationals (`{num, den, variable?}`); 29.97 is 30000/1001.

## Scale rules
- No global resolution ceiling. `capabilityIssues(stage, backend, limits)` checks size and bit depth against one backend's own limits.
- Sizes use `mulSafe`/`addSafe` (exact to 2^53, throw beyond). Tested above 2^31.
- Tiling: `Tiling {tileW, tileH, overlap}`, `tileGrid`, `tileFor(width, height, halo, budgetBytes)`.
- Region of interest: `inputRegion(stage, outTile)` = tile grown by the stage halo, clamped; whole frame for `whole-frame-only` / `global-statistics` ops.
- `haloOf`: fixed halo from the registry; "strength-scaled" (chromatic aberration) uses a placeholder 1 % of frame width x strength. Verify against the real filter before tiled routing relies on it.
- `preflight(plan)`: RAM, VRAM, disk estimates from the plan alone (conservative; tiling lowers RAM/VRAM).
- Resumable manifest (types and checks only): `ResumeManifest {planHash, entries[{stage, unit: frame|tile, frame, tile?, hash, bytes}]}`, `manifestIssues`, `pendingUnits` (a different plan hash invalidates everything; a failed content-hash check re-queues the unit).

## Not covered yet (later stages)
Blend modes, overlay layers and text stages are not yet in the adapter (the export builds them outside `planScene`). Nothing routes stages by capability yet.

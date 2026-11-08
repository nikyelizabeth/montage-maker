Task: SA2-render-plan · Result: done (with the deviations below)

Changes:
- `src/shared/vor/plan.ts` (new): plan types (stage, ops with per-backend capability, `PictureFormat` with bit depth/chroma/transfer/primaries/range/alpha, rational `Rate`), `buildRenderPlan`, per-stage `capabilityIssues` (no global resolution ceiling), `mulSafe`/`addSafe` (exact beyond 2^31), `Tiling`/`tileGrid`/`tileFor`, `haloOf`/`inputRegion` (ROI + halo), `preflight` (RAM/VRAM/disk), `ResumeManifest` types with `manifestIssues`/`pendingUnits`.
- `src/main/renderPlan.ts` (new): adapter `planFromScenes(project, scenes)`: segments → stages with looks, crop, keyframed transform/opacity, transitions, panel opacity, HDR/alpha formats.
- `src/main/render.ts`: only `export` added to `Segment`, `LanePlan`, `ScenePlan`, `planScene`, plus a new read-only `exportScenePlans`. No existing line of export logic changed.
- `test/renderPlan.test.ts`, `test/renderPlanScenes.test.ts` (new), `docs/spec/2026-11-05-render-plan.md` (new).

Commits: cb0bf47 "1.6.5 engine: SA2-render-plan: ..."

Checks: `npm run typecheck` clean. `npm test`: 2034 tests, 2033 pass, 0 fail (one not counted as pass: skipped/todo, not inspected). `npm run build` OK. New tests: 11 pass.

Deviations / open questions:
- Export is byte-identical by construction (nothing the export runs was edited), not by a run: I did not run the ARCH-3 parity suite or an export, because that needs the app harness and the diff has no render-path change. Run `planning/app/checks/arch3-parity.mjs` if you want it confirmed.
- `planScene` cannot be loaded by the unit-test loader (render.ts imports modules with TS parameter properties). The adapter is tested on ScenePlan-shaped fixtures, not on a real `planScene` output.
- "Plans for the ARCH-3 fixtures": every id in `parity-fixtures.json` gets a plan stage in the test (all 27 operations), not a full project per fixture.
- Strength-scaled halo (chromatic aberration) is a placeholder: 1 % of frame width x strength. Check it against the real filter before tiled routing uses it.
- Blend modes, overlay layers and text are not in the adapter yet (the export builds them outside `planScene`). Documented in the spec.
- `preflight` constants (frames in flight, 0.1 byte/pixel intermediates) are conservative guesses, not measured.
- The uncommitted `src/renderer/src/styles.css` change and `.vscode/` were already present; I left them out of the commit.

In-app checks: none (no UI change).

Manual checks needed: none. Optionally run the ARCH-3 parity script once.

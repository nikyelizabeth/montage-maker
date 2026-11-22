# IMG-brushes (slim IM-7 brush engine)
Agent: Claude
Result: done

## What
- New pure module `src/shared/imageBrush.ts`: one `BrushParams` schema (radius, hardness, opacity, flow, spacing, smoothing, pressure), `cleanBrush` (hostile-input clamp), Mirage presets (Soft, Hard, Airbrush, Detail), `cleanBrushPresets` (saved list, max 16, additive), `pressureOf` (Pointer Events: mouse = no pressure, pen floored at 0.05), `smoothPoints` (deterministic exponential follower, ends kept).
- `src/shared/imageMasks.ts`: `PaintStroke` gains optional `opacity`, `flow`, `spacing` and per-point `p` (pressure). Old strokes read and render identically (test asserts default-spacing raster equals the old raster and old strokes gain no keys). `rasterizePaint` takes pressure-scaled radius, spacing, and builds flow/opacity strokes in one reused buffer (bounded memory, raster long side stays <= 1024).
- `imageMasksUi.tsx`: brush state is `BrushParams`; pointer events carry pressure; strokes are smoothed and decimated on commit; panel has presets, Opacity, Flow, Spacing, Smoothing and Pen pressure. Strokes are committed as additive stack data, so Reset / undo behave as before.
- Help `docs/help/image/masks.md` updated; brush help shot refreshed from the harness; MAP regenerated.

## Tests
- `npm run typecheck`: clean.
- `test/image-brushes.test.ts`: 8 pass, 0 fail (includes 64-stroke 12000x8000 budget test, about 3 s).
- `test/image-masks.test.ts`: 7 pass, 0 fail.
- Harness `image-masks-ui.mjs` via hw.ps1: ALL PASS (12 checks).
- Full `npm test`: tests 6911, pass 6899, fail 0 (rest skipped).

## Deviations / not done
- Shots only at 1366x768 (the existing harness size); extra desktops 2/3/4 not run.
- Tilt not used (documented). Brush preset save UI not added: the saved-preset schema and cleaner exist, a "save current brush" button is a follow-up. Retouch tools do not exist yet, so only mask paint consumes the engine.
- Nothing added to exposed-commands.json; no new IPC channels.

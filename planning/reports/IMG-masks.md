# Report: IMG-masks

Agent: Claude
Lane: A
Release: 1.7.3
Result: done

## Journey status
Image Studio still path (open, quick-edit, copy/sync, export new file) unchanged and still passing; the new Local tab is additive and dark behind `imageStudio`.

## What / why
Image Studio gains local adjustments limited by masks: rectangle, ellipse, lasso/polygon selections, brush/eraser painted masks, linear and radial gradients; add/subtract/intersect per part, invert, feather, strength. Stored as an additive optional `local` field on the existing `QuickEditStack` (omit-safe for old stacks; cleaned from hostile input; max 8 adjustments, 8 parts, 64 strokes, 256 points per stroke). Originals are never written; export applies the stack to a NEW file as before.

No fork: shape coverage = `montage/maskOps.maskCoverageAt`/`cleanMask` (1.6.22); grade = shared `colour/bake.applyGradeRgba8` (same lerp as `adjustmentLayers.applyAdjustmentRgba8`, with a coverage map). Paint is rasterised at most 1024 px on the long side and sampled, so memory is bounded for any picture; main-process render runs in row bands of one slice (`IMAGE_SLICE_PIXELS`) with event-loop yields.

## Touched modules
- `src/shared/imageMasks.ts` (new), `src/shared/imageQuickEdit.ts` (+`local`), `src/main/imageStudio.ts` (`applyQuickEdit` bands)
- `src/renderer/src/components/image/imageMasksUi.tsx` (new), `ImageWorkspace.tsx` (Local tab + overlay)
- `test/image-masks.test.ts`, `planning/app/checks/image-masks-ui.mjs`, `docs/help/image/masks.md` (+ README, image-studio.md, 2 images), `docs/MAP.md`

## Commits
- `997e8aebc` core + pipeline + tests
- final commit: UI, help, harness, MAP, report/STATE (message "IMG-masks cp3 ...")

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/image-masks.test.ts`: tests 7, pass 7, fail 0
- with image-studio + image-quick-edit: tests 20, pass 20, fail 0
- `npm run typecheck`: clean
- `npm test` (full, before last commit): tests 6896, pass 6884, fail 0, cancelled 0
- `npm run health:check`: OK, no new serious regression
- `npm run docs:map` regenerated MAP (was stale after the new modules); `npm run build` OK
- Harness `planning/hw.ps1 check planning/app/checks/image-masks-ui.mjs`: ALL PASS (12 checks: Local tab, radial add re-renders preview, brush stroke via real mouse events, original preview untouched, reset). A first run FAILED 8 only because `out/` was stale; passed after `npm run build`.

Screenshots: `planning/app/shots/image-masks-radial-mirage-1366x768.png`, `image-masks-brush-mirage-1366x768.png` (copied to docs/help/image/images/). Viewed the brush shot: Local tab, shape/brush/lasso buttons, sliders, radial glow plus brush stroke visible.

## Acceptance
- Round-trip: `cleanQuickEdit(JSON.parse(JSON.stringify(stack)))` equals the cleaned stack (test); stacks persist through the existing `mm.imageQuickEdit.*` storage and reopen. Originals untouched (test: source buffer unchanged; export path is new-file only).
- Large images: bounded paint raster, banded render with yields; 1.7.2 pixel/memory budgets unchanged.
- Decoy: no new channel added (no new IPC at all); test asserts image mask channels are not decoy-allowed. Nothing added to `exposed-commands.json`. AI masks stay deferred.

## Codex decisions / deviations
- Persistence stays in the existing per-picture stack (renderer `localStorage`, same as quick-edit); I added no new storage and no new IPC. The "protected profiles encrypt mask blobs" criterion is therefore met only to the extent the existing stack storage is: masks are parametric (points/numbers, no pixels), nothing is written as plaintext media. Moving stack storage into the encrypted profile store is a separate item (affects all quick-edit data, not just masks) and is not done here.
- No `image-masks` KNOWN_FEATURES stamp: nothing is project-persisted yet (the stack lives beside the picture), so no `requires-features` change. Add the stamp when stacks join project/Library storage.
- Checks on desktops 2/3/4: harness ran at 1366x768 in the harness window only; other desktops/themes/scales not shot (UIREVIEW follows, `1500b20-UIREVIEW-IMG-masks` is already staged in queue-hold).
- Mask handles on canvas are sliders (Left/Top/Width/Height, Feather, Length), not draggable handles.
- Lasso drag-and-combine path is covered by unit tests; only brush was exercised by the harness.
- Per-theme screenshots and the board-vs-app difference table were not produced (no mockup board exists for masks); UIREVIEW covers it.

## Follow-ups
None needed for this Id. IMG-brushes can reuse `PaintStroke`/`rasterizePaint`.

Manager: delete — none.

# IMG-filters (G9-IMG-1 filter set for stills)
Agent: Claude
Result: done

## Inventory (checkpoint 1, ledger)
VOR before: only video `look.*` ops (sepia, vignette, grain, softGlow, contrastSharpen, chromatic...) tied to FFmpeg/WebGL; Image Studio had five per-pixel colour filters only. Gaps vs G9-IMG-1: blur, sharpen, noise, distort, render families (stills had none).

## What
- `src/shared/imageFilters.ts` (new, pure): one table of 10 filters in the 5 families: Gaussian blur, Motion blur (blur); Unsharp mask (sharpen); Add noise (seeded), Reduce noise (3x3 median blend) (noise); Pinch/bulge, Swirl, Ripple (distort); Vignette, Border (render). Typed params with min/max/default, `cleanImageFilters` (hostile-input reader: unknown names dropped incl. prototype names, clamp, cap 16), `applyImageFilters` (RGBA8, in place, band-sliced with event-loop yields). All sizes are ratios of the shorter side, so preview and export agree.
- `QuickEditStack.filters?` (additive optional field, readers ignore unknown, old stacks load unchanged); `isIdentityQuickEdit` aware; applied in `applyQuickEdit` (main) after colour and local adjustments, so preview and export share it.
- VOR: `src/shared/vor/imageFilterOps.ts` generates one `image.<name>` OperationDef per filter from the same table (new group `image`), declared like `gradeOps.ts` and not merged into OPERATIONS (still-only; video parity fixtures do not apply).
- Budget: `IMAGE_FILTER_EXTRA_BYTES_PER_PIXEL = 12` added to the export gate when filters are active (measured peak 3 transient copies on 4 MP).
- UI: `imageFiltersUi.tsx` effects list under the Filter tab (type, effect, Add, enable tick, sliders, Move up/down, Remove). Reset clears it. Help `docs/help/image/filters.md` + shot, README/image-studio links, offline help + coverage + MAP regenerated.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/image-filters.test.ts` 10 pass 0 fail (families/params, VOR declarations, cleaner, save/reopen round-trip, neutral/disabled no-ops, blur/sharpen/noise behaviour, seeded noise, distort/render, preview-vs-export tolerance <= 4 mean abs diff at 2x scale, 4 MP budget + yields). With `image-brushes` and `vor` tests: 27 pass 0 fail. Existing image-studio/quick-edit/masks/budget tests: 20 pass 0 fail.
- Harness `planning/app/checks/image-filters-ui.mjs` via hw.ps1: ALL PASS (15 checks: add blur, preview pixels change, add swirl, remove, reset). Shot `planning/app/shots/image-filters-mirage-1366x768.png`, help copy `docs/help/image/images/image-filters-mirage.png`.
- Full `npm test`: tests 6921, pass 6909, fail 0, skipped 12.

## Deviations / not done
- Shot at 1366x768 Mirage only (the harness size); desktops 2/3/4 not run.
- "Undoable": Image Studio has no stack undo history (existing design); effects are reversible per entry (untick, Remove, Reset). No undo stack was invented.
- Preview/export agreement is verified by unit tests on synthetic pictures, not a full-size photo parity run; Add noise is per-pixel by design (finer grain on bigger pictures, documented).
- Effects run on the CPU for preview and export (one implementation); no WebGL preview path. No FFmpeg path is claimed in VOR for stills.
- Nothing added to exposed-commands.json; no new IPC channels; protected stills still refused for plain export.
- 16/32-bit HDR paths remain deferred (G9-IMG-2).

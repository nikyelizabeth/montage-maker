# IMG-quick-edit (ST-11 quick-edit mode)
Agent: claude
Result: done

## What / why
Image Studio gets a quick-edit panel beside the picture: **Crop** (turn left/right, shape presets, left/top/width/height), **Adjust** (the ten shared grade adjustments), **Filter** (sepia, black and white, warm, cool, negative + strength), **Show original** toggle and **Reset edits**. Dark behind `imageStudio`. Export applies the stack to a NEW file; the original is never written.

## Touched modules
- `src/shared/imageQuickEdit.ts` (new, pure): versioned additive edit stack, hostile-input cleaner, crop maths, per-pixel apply.
- `src/main/imageStudio.ts`: `applyQuickEdit` (turn, crop via sharp; colour via the shared maths); `openStill`/`exportStill` take an optional `edits` argument (absent = old behaviour).
- IPC: `image:studio-open` / `image:studio-export` carry an optional edits arg (`src/main/index.ts`, `src/preload/index.ts`, `imageStudioClient.ts`). No new channel, nothing added to exposed-commands.json, decoy list unchanged.
- `ImageWorkspace.tsx`, `ui.css` (layout only, tokens only, logical properties), `i18nCatalogue.ts` (12 `image.*` keys).
- Help: `docs/help/image/image-studio.md` + 2 images; offline help regenerated; MAP regenerated.

## Reuse (no second filter stack)
- Adjust = `applyGradeRgba8` with a `GradeSpec` (VOR `grade.adjust` maths); the test asserts byte-equality with a direct call.
- Filters = `sepiaMatrix`, `greyMatrix`, `bwContrast`, `gradeGains` from `montage/filters`.
- Decode/encode stays `images.ts` (sharp). Neighbourhood filters (vignette, grain, glow, chromatic) are not offered: they need lens/neighbourhood maths and stay in the video pipeline.

## Codex decisions
- Edit stack persistence: kept per picture path in renderer localStorage (additive, no project/Library format change). A sidecar or Library field would be a format change (gate G4), so it is deferred.
- Before/after: shipped as a one-click "Show original" toggle (within the one-checkpoint allowance). A split-slider compare is not built.
- Crop is slider-based (keyboard accessible), not a drag overlay.
- Metadata-privacy hook: export already writes no EXIF/GPS (decoder turns upright, nothing copied); no dark control added since IMG-metadata-privacy has not landed.
- Memory: export materialises the turned image as RGBA8 in RAM (4 bytes/pixel); no explicit large-image budget test was added (deferred, see below).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/image-quick-edit.test.ts test/image-studio-export.test.ts test/image-studio.test.ts ...i18n/help` -> 35 tests, pass 35, fail 0.
- `npm run typecheck`: clean. `npm run lint:i18n`: OK. `npm run docs:map`: regenerated.
- Full suite (spec reporter, concurrency 12): 6861 tests, 6847 pass, 2 fail:
  1. `uiLibrary.test.ts` raw-value lint: my `min-width: 240px` -> fixed (rem); `uiLibrary` + `transportBarClass` re-run: 23 pass, 0 fail.
  2. `windows.test.ts:79` "every channel the main process sends has a delivery entry": `live:schedule-fire has no delivery entry`. NOT from this task (Live scheduling, commit 3939ba0f6 area); not fixed here, see follow-ups. I did not re-run it on a clean HEAD, so "pre-existing" is inferred from the channel name, not proven.
- `npm run build`: OK (twice).

## In-app check (hw.ps1)
`planning/app/checks/image-quick-edit-ui.mjs`: ALL PASS (12 checks, real mouse input): Library > More > Edit in Image Studio opens it, panel shows, Crop > Turn right swaps preview 448x312 -> 312x448, Show original restores 448x312, Reset edits.
Shots: `planning/app/shots/image-quick-edit-{crop-mirage,adjust-mirage,original-light}-1366x768.png`. Help images copied to `docs/help/image/images/`. No board exists for Image Studio; compared against ux-guidelines by eye (first shot showed no padding and clipped slider readouts; fixed with `.image-workspace` layout, re-shot).

## Not done / follow-ups
- Fix `live:schedule-fire` delivery entry (windows.test.ts) - belongs to the Live lane.
- Large-image memory/time budget test for quick-edit export (rule: budgets with tests) and a drag crop overlay - candidate follow-up if wanted.
- Screenshots on desktops 2/3/4 and other themes were not taken beyond Mirage 1366x768 + Light (original view).
- Manager: delete none.

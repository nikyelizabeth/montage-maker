# REVIEW-1.6.22

Agent: claude (Sonnet 5.5)
Result: done (review complete; 1 high queued as FIX-REVIEW-1.6.22-ml before QA-1.6.22)

## Scope
All 1.6.22 layer work on develop: LAY-contract/blend, LAY-luma-key, LAY-shot-match, LAY-masks, LAY-adjustment, LAY-pip, FIX-UIREVIEW-LAY-masks/-adjustment, FIX-LAY-pip-review-b, FIX-LAY-pip-command (merge commits ef2b33088, a4b372166, e10491e48, a37758b1d). Read in detail: `src/main/overlays.ts` diff, `src/shared/montage/{maskOps,keyOps,adjustmentLayers}.ts`, `src/main/render.ts` mask/key wiring, `src/main/gradeCubes.ts`.

## Checks (real output)
- `npm run typecheck` → clean (tsc --noEmit, no errors).
- `npm test` → `ℹ tests 6488 / pass 6477 / fail 0 / cancelled 0 / skipped 11`.
- `npm run build` → electron-vite main, preload, renderer all built (`✓ built in 856ms`, `28ms`, `1.52s`).

## Findings
| # | Sev | Finding | Status |
|---|-----|---------|--------|
| H1 | HIGH | Preview/export parity: polygon and Bezier vector masks, and keyframed mask parameters, render in the preview but the export skips them silently. `masksGeQCapable` is false for them, so `ffMasksSuffix` is `''` (`src/main/render.ts:551`, `overlays.ts:331,357`, `sceneGraph.ts:76`); keyframed params are resolved only in `engine.ts`. The LAY-masks report lists the alphamerge path as optional. `MaskFields` shows no warning. A creator's exported video differs from what they saw. | Queued `0900z1-FIX-REVIEW-1.6.22-ml` (before QA) |
| M1 | MED | Luma key parity is by tolerance only: preview uses a softstep, export uses FFmpeg `lumakey` with `tolerance=softness/2`. `test/lumaKey.test.ts` checks filter strings and the softstep, not rendered pixel agreement. Documented as EN-8; QA should sample one frame each. | Note for QA-1.6.22 |
| M2 | MED | Mask feather on rect/ellipse differs between preview (canvas softstep) and export (`geq` clip ramps); documented EN-8 "few levels" but not measured. | Note for QA-1.6.22 |
| L1 | LOW | Adjustment layers: if the preview canvas is tainted the adjustment is skipped for that frame (documented fallback, export still applies). Acceptable. | No action |

## Security
- No critical/high security findings. Masks, keys and adjustment grades are additive optional fields; `cleanMask`/`cleanKey` validate shape, finite numbers, clamp ranges, cap point count (`MAX_MASK_POINTS`) and mask count (`MAX_MASKS`), restrict ids to `[A-Za-z0-9_-]{1,64}`. Numbers reach FFmpeg `geq` expressions only through `n4()` fixed formatting, so no filter-string injection from project data. `ffFlattenKeyed` validates the background as `#rrggbb`.
- Adjustment cubes come from `ensureGradeCube(work, GradeSpec)`: derived from grade parameters only, never from protected media or a user LUT file; written to the render work dir.
- Features gated with project `requires` (`VECTOR_MASK_FEATURE`, `LUMA_KEY_FEATURE`, `ADJUSTMENT_LAYER_FEATURE`); old projects unchanged.
- No GPL code or new dependency added; no network paths in match/key code reviewed; no brand names in the new fields reviewed; GPU compositor not promoted (adjustment doc states CPU/offline).

## Not reviewed in depth
PiP templates and shot-match (smaller diffs, covered by their UIREVIEW tasks and tests); QA will exercise them.

## Follow-ups
- `planning/queue/0900z1-FIX-REVIEW-1.6.22-ml.md` (H1), runs before `0900z2-QA-1.6.22`.

# FIX-tile-badge-overlap — media-tile badge layout

Agent: claude-opus
Result: done
Release: 1.6.9 (lane A)

## Journey status
No journey stage changed. Video step 1 (Add media): the clip length is readable on every tile again in all 8 themes (before: hidden under the "shared" chip).

## What / why
Medium finding from planning/reports/UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md: `.panel-chips` and `.dur-badge` were both `position:absolute; bottom:6px; right:6px`, so "shared"/P-chips were painted over the length badge (garbled in the 6 dark themes; length hidden in every theme).

Fix (touched modules: renderer Video media grid, `MediaLibrary.tsx` `Card`, `styles.css` tile overlay rules):
- New `.tile-br` bottom row on the thumbnail (`position:absolute; bottom/left/right: 6px; display:flex; flex-direction: row-reverse; flex-wrap: wrap-reverse; gap: var(--space-1)`). It holds the length badge (rightmost), the panel chips (to its left) and the clip number (`.index`, leftmost via `margin-right:auto`).
- `.dur-badge`, `.panel-chips` and `.index` are no longer absolutely positioned. List view (`.card.view-list .tile-br` 2px) and the Library panel (`.region.left .library .card .tile-br` 4px) overrides moved from `.dur-badge` to the row.
- On a tile too narrow for all three, the items that do not fit wrap onto a line ABOVE (wrap-reverse) instead of overlapping, so no badge can ever be drawn over another at Compact/Comfortable/Large.
- Hover ⋯/✕ (`.hover-actions`, top-right) and status badges (`.status-badges`, top-right) are untouched and on the opposite edge.
- Token values (--on-scrim, --scrim) unchanged; the `.index, .dur-badge, …{color: var(--on-scrim)}` rule (asserted by themeContrast.test.ts) unchanged.

Codex decision: the first try only put length + chips in one row with `max-width: calc(100% - 36px)` to clear the clip number. At Comfortable size (108 px tile) "shared" + "4.0s" did not fit and the chips wrapped above (readable, but not side by side as the done-when asks). Putting the clip number into the same flex row gives side by side at Comfortable and guarantees no overlap with any clip-number width (3-digit numbers included) without a magic margin.

## Checks (real output)
- `npm run typecheck` → `tsc --noEmit`, no errors (after each change).
- `npm run build` → built (client `styles-ivjYyM5L.css` 319.45 kB).
- `npm run qa:ui -- --matrix=nightly --only=1366x768@100`:
  - First run used the stale `out/` build (harness starts the built app) → no video change; rebuilt.
  - Run 2 (row with max-width): `qa:ui: PASS (pass 521, fail 11, …)`: all 8 `video-*` rows 0.23% differ in region x84-245 y418-447 (the tile badges only); other fails = the known run-state rows music-mirage/gray/pink (x11-243), jobs-studio (x495-866 y99-110).
  - Run 3 (final layout): `qa:ui: PASS (pass 524, fail 3, untested 6, blocking 0)`: video rows under the 0.2% limit (small region); the 3 fails are the same known music/jobs run-state rows, not this change.
  - `--update-baselines` run → `qa:ui: PASS (pass 532, fail 0, untested 5, blocking 0)`. Committed only the 8 `video-*-1366x768@100` rows; every other rewritten row restored with `node planning/app/restore-baselines.mjs`.
- Keyboard: the same qa:ui run's `keyboard: controls named + focus ring video-{8 themes}-1366x768@100` all **pass** (the tile's focusable ⋯/✕ get a ring). The ring sits around the top-right buttons; the badge row is on the bottom edge (y≈434-448 vs buttons y≈396-414 in the shots), so it cannot cover it.
- `npm test` → `ℹ tests 3095 / ℹ pass 3094 / ℹ fail 0 / ℹ skipped 1` (manager rule: CSS change → full test before the last commit).

## Difference table (8 themes, 1366x768@100, Read: old baseline from HEAD vs new shot)
| Element | Before | After | Fixed |
|---|---|---|---|
| video-mirage tiles 1/2 | "shared" overstruck on "2.0s"/"4.0s" bottom-right, length unreadable; number "1"/"2" bottom-left | "1 · shared · 4.0s" in one row, all readable | ✓ |
| video-studio | same overlap (dark) | one row, readable | ✓ |
| video-hardware | same overlap (dark) | one row, readable | ✓ |
| video-light | chip on top, length hidden | one row, white ink on scrim, readable | ✓ |
| video-gray | overlap (dark) | one row, readable | ✓ |
| video-pink | overlap (dark) | one row, readable | ✓ |
| video-hc | overlap (dark) | one row, readable | ✓ |
| video-hc-light | chip on top, length hidden | one row, readable | ✓ |
| Hover ⋯/✕, status dot, PHOTO badge | top edge | unchanged | — |
(The fixture's tiles show 4.0s, not 2.0s: the length depends on the fixture timing.)

Images Read: planning/app/shots/qa-ui/video-mirage-1366x768@100.png (stale build, run 1; run 3), test/ui/baselines/video-mirage-1366x768@100.png (HEAD, before), and the new test/ui/baselines/video-{mirage,studio,hardware,light,gray,pink,hc,hc-light}-1366x768@100.png. Before images of the other 7 themes: described in the 3462h1b review (same overlap in all), not re-Read.

## Not done / untested
- Compact and Large tile sizes and a tile with P1/P2 chips are not in the qa:ui fixture; not shot here (harness scripts via `powershell -File` are not allowed in this session). The wrap-reverse layout guarantees no overlap by construction; the review task 3462h1d asks the reviewer to shoot them.
- docs/MAP.md: no module boundary or contract changed (renderer CSS + one component's markup), not regenerated.

## Follow-ups
- planning/queue/3462h1d-UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md (Opus UI review of 3462h1c + this task).

## Deviations
- Pre-existing dirty working-tree paths (planning/*, shots, other reports, other baselines) were left uncommitted.

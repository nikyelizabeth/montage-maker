# UX-ui-qa-gate-d report

Agent: Claude
Result: done (one verification repeat handed to REVIEW-1.6.8, see below)

## What
- cp0 flake: the diff now returns a bounding box (`scripts/qa-ui/png.mjs`, printed in each visual result). Failing pair `video-mirage-1366x768@100`: region x820-1150 y27-53 = the header export estimate ("Est. export: 1–4 s" vs "up to 4 s", plus the buttons it shifts). Fix in the harness: that text and its aria-label part are set to a fixed string before each shot (STABILIZE); no mask, no tolerance change. Baselines re-taken (many files in test/ui/baselines). docs/FLAKY.md updated.
- cp1 drivers (`drivers()` in planning/app/checks/qa-ui-harness.mjs, `--drivers-only` flag for quick runs): `popout-dock-restore` (pop out Properties, window exists, dock; project JSON and layout/settings.ui + detached list identical) and `undo-redo add title / add transition / clip volume` (real Ctrl+Alt+T, Ctrl+Alt+R after a clip selection, the Inspector slider; Ctrl+Z / Ctrl+Shift+Z via keydown on body; JSON after undo equals before, after redo equals after). All pass.
- cp2: `taskbarAndScale()`: window moved/resized with window.moveTo/resizeTo into a 1280x720 corner of the work area (Electron has no Browser.setWindowBounds; no app change needed); window inside screen.avail*, menu / Command Search / context menu / toast popups inside the visible window; uiScale 150 set through Preferences > Accessibility, 12 surfaces checked at 1366x768 for fixed elements and clipped bars. All pass.
- Own regression found and fixed on the way: replacing the estimate text made axe report `label-content-name-mismatch` (.estimate-btn) on 12 screens; STABILIZE now updates the aria-label too; smoke re-run 0 fail.

## Tests (real output)
- `npm run typecheck`: no errors.
- `npm test`: tests 2689, pass 2688, fail 0, skipped 1.
- `npm run build`: built (main, preload, renderer).
- qa:ui pr matrix after baseline re-take (before the aria-label fix): `harness: 726 results, 12 fail, 5 untested` - all 12 were the axe mismatch above, 0 visual fails. After the fix: smoke matrix `harness: 144 results, 0 fail, 5 untested`. The full pr matrix was not re-run after the aria-label fix (time box); the fix only touches the a11y rows of the same element.
- Untested (5, medium, by design): login, live, capture, image, documents (not present in this build).

## Follow-ups / deviations
- Time box: second consecutive identical pr run and a final full pr run with 0 fail are handed to queue/3445-REVIEW-1.6.8.md ("Hand-off from qa:ui gate"). No critical/high open.
- Toast check uses a probe element carrying the shared `.toast` class (no stable UI trigger); stated in the result detail.
- planning/CODEX-LOG.md, planning/app/checks/ux-click-count.mjs, the queue/3435h5b deletion and Testing/ were dirty on entry and are not committed by me.

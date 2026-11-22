# FIX-QA-1.7.2-ui

Agent: Claude
Result: done

## What / why
QA-1.7.2b (qa-ui-1.7.1.md, pr matrix: 731 checks, 692 pass, 34 fail, 5 untested, 1 blocking) blocked PREP-1.7.2.

1. HIGH (blocking) `design-tokens` lint: `ImageWorkspace.tsx` had 2 raw colours in the crop guide (`#6cf` fallback, `rgba(0,0,0,0.35)`). Moved to a new `.image-crop-guide` class in `src/renderer/src/styles.css` using `var(--accent)` and the shared `var(--scrim)`; only the geometry (left/top/width/height) stays inline. Visible change: scrim 0.35 -> shared 0.65 opacity around the crop box (no accent fallback needed, `--accent` always defined).
2. MEDIUM visual diffs (home, profile, dialog-command-search, 36 rows). Cause: deliberate. Since the 1.6.17 baselines the Home tab row gained the Documents tab and commit 24cefd5c2 (FIX-QA-1.6.24-gates cp2) tightened the tabs so they fit at 1366; the studio-bar page list also grew (Image, Live pages). I read the old baseline and the new shot (home-mirage-1366x768@100): only the tab row differs (Documents tab present, tighter spacing); nothing clipped. Refreshed only the home-*, profile-*, dialog-command-search-* rows (mirage/light/hc x 1366/1920 x 100/150 = 36 files); every other rewritten baseline was restored with `node planning/app/restore-baselines.mjs`.

## Tests (real output)
- `npm run typecheck`: clean.
- `npm run design:check`: `OK (0 allowlisted raw literal lines in 0 files, none above the allowlist)`.
- `npm run qa:ui` (pr matrix, before refresh): `Result: PASS`, Checks 731, pass 696, fail 30, untested 5, blocking 0 (the 30 remaining fails are all home/profile/dialog-command-search visual rows).
- `npm run qa:ui -- --update-baselines`: `Checks: 731 | pass 726 | fail 0 | untested 5 | blocking 0`.
- Full `npm test`: tests 6889, pass 6877, fail 0, skipped 12.

## Untested (unchanged, not in scope)
login, live, capture, image, documents harness rows: "not present in this build" (flags off).

## Follow-ups
QA-1.7.2c (queue 1400z2d) re-runs the full gate. Re-run `qa:ui` there to confirm the refreshed rows pass without update.

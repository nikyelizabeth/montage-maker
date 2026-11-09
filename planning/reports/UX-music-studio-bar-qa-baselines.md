# UX-music-studio-bar-qa-baselines
Agent: Claude
Result: done

## What
- cp1: `ux-music-bar-shot.mjs` extended (Music mirage/light/high-contrast, Combined, Video bars; overflow measurement of every `.studio-bar` child vs the window). New wrapper `ux-music-bar-shot-1366.mjs` runs it at 1366x768 (env prefixes are refused in agent sessions). All shots read: pill + tabs + title + Arrange/Mix/Edit + Search + AI fit at 1366x768, no clipping, no horizontal scroll. No CSS change was needed.
- cp2: the output meter already is the compact teal→amber gradient strip with the real dB readout (previous task). Shot at a playing level (null device test tone, -24.0 dB): `planning/app/shots/ux-music-bar-meter-1366x768.png`. No change needed.
- cp3: qa:ui pr matrix, `--only=1366x768@100` and `--only=1920x1080@150`; baselines refreshed only for music/video/combined x 3 themes at those two sizes (18 files). Cause: Music/Combined/Video studio bar restyle (pill, bordered tabs, Saved dot, Search, AI) plus the owner-decided menu row merge (File Edit View Media AI Tools Window Help). All other rows were restored with `node planning/app/restore-baselines.mjs`.

## Tests (real output)
- Shot check 1366x768: `8/8 passed` (meter -24.0 dB; not clipped for light, hc, mirage, combined, video). Also 7/7 at 1440x900 before the meter step.
- `npm run qa:ui -- --matrix=pr --only=1366x768@100` (before refresh): `FAIL (pass 163, fail 39, untested 5, blocking 10)` — 39 visual rows (every surface: menu row changed on all screens).
- After `--update-baselines` the rerun of 1366x768@100: `PASS (pass 202, fail 0, untested 5, blocking 0)`; 1920x1080@150: `PASS (pass 163, fail 0, untested 5, blocking 0)`.
- `npm test`: tests 2960, pass 2959, fail 0, skipped 1.
- `npm run build`: ok.

## Not committed / still stale
- Non-media baselines (browser, convert, dialog-command-search, home, jobs, library, player, profile, settings, split) at 1366x768@100 and 1920x1080@150 still differ from the new menu row and stay at HEAD: they belong to the menu-merge follow-up 3495zcb (not refreshed here on purpose).
- Other sizes/scales of music/video/combined were not run.

## Board element → built / MISSING
| Element | Status |
|---|---|
| Studio pill, tabs, Saved dot, Arrange/Mix/Edit, Search, AI | built, fits 1366x768 in all 3 themes |
| Five square transport keys, LCD panel, tempo + sig | built |
| Coloured output meter strip with dB readout | built (verified at a playing level) |
| EDIT label + Grid / Slip / Shuffle / Smart tool | MISSING: no such edit modes exist for Music |
| SHORT / INTEGRATED LUFS, TP | MISSING: no loudness data in the Music engine; no fake numbers |
| Transport "More ▾" into studio picker | deviation: kept beside LCD (loop in/out, fold items) |
| Pill on Video bar | not added (Video uses the tab switch/Montage picker; styling shared) |

## Follow-ups
None new; 3495zcb covers the other baselines.

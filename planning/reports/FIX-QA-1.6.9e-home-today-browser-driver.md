# FIX-QA-1.6.9e-home-today-browser-driver

Agent: Claude
Result: done

## What and why
- cp1 cause: `makeProject` (planning/app/checks/lib/fresh.mjs) opens the f1 base project in a first app process and kills it right after saving. The f1 "Today" row lives in the app's localStorage, which Chromium flushes lazily, so whether it survived was a race. The 2026-11-11 baselines for home/dialog-command-search/settings were taken with two rows (qa-ui + f1, f1 card with the "1 gap in coverage" chip); the profile baselines were taken in a run with one row. Later runs gave one row. (The task's finding had the direction reversed: the baseline is the two-row state, the failing runs were the one-row state; confirmed by reading `test/ui/baselines/home-mirage-1920x1080@100.png` and the fresh shot, and by a diagnostic dump of `mm.todaySteps.Tester`, which held only the qa-ui row. No app change: App.tsx recording code is identical to the baseline commit.)
- cp2 fix: `planning/app/checks/qa-ui-harness.mjs` writes the f1 Today row (same shape as store/todaySteps.ts) after `app.open(f)`, so every run shows two rows. Result: home, dialog-command-search and settings pass again. The profile baselines (mirage/light/hc at @100 and @150) were from the one-row state, so those six were refreshed (cause named above) with `--update-baselines --only=1920x1080@100/@150`; only the six profile PNGs were committed and `node planning/app/restore-baselines.mjs` reverted the other 9 rewritten rows ("9 changed, 9 restored to HEAD, 0 still differ").
- cp3: the driver `planning/app/checks/browser-real-clicks.mjs` passes alone (exit 0, top-level `"ok": true`, all sub-checks true). In the pr matrix the row failed with exit 0 and `"ok": true` in its own output, so the harness result parsing was the fault. `browserRealClicks()` in qa-ui-harness.mjs now parses the driver's JSON robustly (tries each top-level `{` line, cuts after the last closing-brace line, ignores stderr text around it). The row passes in a pr run.

## Commits
- 1ae4da62 harness Today row + 6 profile baselines (Claude)
- (second commit) harness JSON parse fix, report, log, STATE (Claude)

## Tests (real output)
- `npm run qa:ui -- --only=1920x1080@100` before fix: 9 fail; after fix: only profile x3 failed; after baseline refresh: PASS (pass 202, fail 0, untested 5).
- `--only=1920x1080@150` after refresh: PASS (pass 163, fail 0, untested 5).
- pr matrix (qa:ui with wait-qa-ui.mjs): first run FAIL (browser driver row, parse; music-light-1366x768@100); after the parse fix: `Result: PASS (no critical/high failure)`, Checks 731, pass 724, fail 2, untested 5, blocking 0.
- Remaining medium fails (cp4, not fixed, listed for QA-1.6.9f / queue/3498a3): `music-light-1366x768@100` 0.44% (region x11-243 y88-742) and `music-mirage-1366x768@150` 0.36% (region x18-365 y131-1114). Untested (unchanged): login, live, capture, image, documents.
- typecheck/npm test not run: only planning harness and PNG baselines changed.

## Deviations
- cp4 left to QA-1.6.9f (task allowed it). Which two music rows fail varies between runs (earlier runs listed mirage/light @100/@150), which suggests a small nondeterministic layout/animation difference in the music left panel: needs a look at both images.
- Agents cannot `cp`; the baseline refresh used qa:ui `--update-baselines` as the baseline rule describes.

## Manager: delete
none

# CE-help-demo-i18n (1.6.17, lane A)

Agent: claude
Result: partial
Lane: A
Follow-up: `planning/queue/0400a3b-CE-help-i18n-extract.md` (checkpoint 3, i18n extraction)

## Journey status
Help for the 1.6.17 core-editing features that are on develop now has a page each, a COVERAGE footer and a test. A tutorial "Edit a rough cut with the keyboard" (J4 timeline edit) is written and its model steps are walked by a test. The i18n checkpoint is not done. The on-disk demo project is not shipped.

## Dependency
`Depends: CE-keyboard-first` is done (log line `57e40e28e`, 2026-11-19). The task ran.

## Checkpoints
1. **Coverage: partial.** `docs/help/COVERAGE.md` has a manual-add footer for the develop-present 1.6.17 pages (monitors, 3/4-point, trim, match frame, J/L, subclips and range markers, disable clip, edit index, lane lock and sync lock, keyboard editing, burn-in review copy). `test/helpCoverage1617.test.ts` checks each page exists with content and that COVERAGE links it. The lane B features (generators, credits roll, clip normalize and gate, slow-motion conform, waveform zoom and lane meters, marker export) have pages written on lane-b, but their commits are not ancestors of develop (checked with `git merge-base --is-ancestor a7ca880c5 HEAD` → exit 1). Their pages are not on develop, so their rows stay "pending merge" in the footer. Not written here: writing them on develop would duplicate lane B work.
2. **Demo project and tutorial: partial.** `docs/help/tutorials/rough-cut-keyboard.md` is written. Its keys were checked against `docs/help/video/keyboard-editing.md` and `three-four-point-edits.md`. `test/roughCutDemo.test.ts` walks the model on a synthetic, in-memory project: 3-point insert (`inferPoints` + `editInsert`), slip trim (`slipTrim`) and a J cut (`setClipJL`). It does not ship a `.montage.json` demo file. Shipping one needs a `Open demo project` path in src (Must-not-touch), so the file is not built. Monitor steps are manual.
3. **i18n: blocked by scope.** `src/shared/i18nCatalogue.ts` has no 1.6.17 keys. The labels for these surfaces are hard-coded in renderer components, and moving them needs src changes that this task forbids. Adding unused catalogue keys would break the "keys added with the code that uses them" rule, so none were added. Follow-up `0400a3b` covers it.

## Codex decisions
- Coverage footer lists the develop pages only; lane B pages are named as pending, not as present.
- Tutorial says plainly that no demo file ships and that the walk is on synthetic model data.
- Trim tutorial steps use only keys confirmed in `keyboard-editing.md` (I, O, X, Alt+O, comma, period, Shift+T, B/N/Y, Shift+J/L, F, Shift+R, Ctrl+Z). Ctrl+S and Tab-to-select were removed because they were not confirmed.

## Commits
- `643c21c46` — CE-help-demo-i18n cp1: 1.6.17 core-editing help coverage footer + helpCoverage1617 test (Claude)
- `c0078d68f` — CE-help-demo-i18n cp2: Edit a rough cut with the keyboard tutorial + roughCutDemo fixture walk (Claude)
- final commit — this report, STATE and log line (Claude)

## Tests (verbatim)
- `npm run typecheck` — exit 0 (`tsc --noEmit`, no output), run after the test fixes and before each commit.
- `node --import ./test/ts-hooks.mjs --test test/helpCoverage1617.test.ts` — `ℹ tests 3 / pass 3 / fail 0`.
- `node --import ./test/ts-hooks.mjs --test test/roughCutDemo.test.ts` — `ℹ tests 4 / pass 4 / fail 0`.
- `node --import ./test/ts-hooks.mjs --test test/offlineHelp.test.ts test/help.test.ts` (with the two above) — `ℹ tests 16 / pass 16 / fail 0`.
- Full `npm test`, run 1 — exit 1. The output was truncated in the middle and no summary was visible, so the failing test cannot be named. Chunked reruns of every file group (a–c 1208/0 fail, d–f 524/0, g–h 193/0, i–m 1452/0, n–r 1088/0, s–z 1502 with 1499 pass and 0 fail, tsx and ui 188/0) all pass. `test/audioProtectionMigration.test.ts`, the file with the last line seen before the cut, passes alone (4/4).
- Full `npm test`, run 2 — `ℹ tests 6155 / pass 6145 / fail 0 / skipped 10 / cancelled 0`, `ℹ duration_ms 366085`, no failing-test block, no error exit shown. This is the last commit's check.
- `npm run build` — `electron-vite build` finished: main, preload and renderer built (`✓ built in 741ms`, `29ms`, `1.46s`). Only the existing INEFFECTIVE_DYNAMIC_IMPORT warnings were printed.
- Run 1 is recorded here as unresolved. If run 1's failure recurs, the next QA should capture a persisted output file and name the test. Nothing was added to docs/FLAKY.md because no test was named.

## In-app / screenshots
None. These are help pages and model tests. No UI changed. The harness shot for the tutorial is not taken; the page says the walk is manual.

## Files not committed
The working tree was dirty on entry (many `planning/` files, `Testing/`, `vendor/ffmpeg-public-safe/`, deleted queue files). They were not committed. Only the files named above were staged.

## Follow-ups
- `planning/queue/0400a3b-CE-help-i18n-extract.md`: cp3 i18n extraction for the 1.6.17 core-editing surfaces (needs renderer text moves).
- Lane B merge: the pages for generators, credits roll, clip normalize and gate, slow-motion conform, waveform zoom and lane meters, and marker export (`planning/reports/CE-*.md` on lane-b) must land on develop before their COVERAGE rows change from pending to present.
- A `.montage.json` demo project and an in-app "Open demo project" for the video demo need a src task (not in this task's Owns).
- The runner promoted `0400a3b` to Status ready while this session ran; it has not been started by this session.

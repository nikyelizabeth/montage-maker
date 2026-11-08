Task: H1-test-harness-fresh · Result: done

Full report: this file is the copy of planning/REPORT.md at commit 967c95b.

## Summary
- Commit 967c95b "Tests: shared fresh-instance helper; empty panels match in Preview and export". Typecheck clean; npm test 1330 tests, 1329 pass, 0 fail, 1 skipped; build ok.
- App fix (`src/renderer/src/preview/compositor.ts`): opaque panels fill their cell with the project background first, so an empty panel and the Fit bars of a top panel hide an overlapped panel as in the export (Layout > Background promise). Overlapping photos, whole frame: max 233 / 32,382 values over 8 before, max 10 / 414 after.
- G2 "hang": `saveProject(p, { plain: true, filePath })` always opens the Save dialog (plain = unencrypted copy). Helper saves with `filePath` only, with a 20 s timeout and clear error. Project path on the command line is lost to session restore; new test hook `MM_TEST_OPEN_PATH` (unpackaged + MM_TEST_HOOKS=1 only, tested) answers the Open dialog.
- Helper: `planning/app/checks/lib/fresh.mjs`; example `checks/h1-run.mjs` (11/11 pass); docs in planning/app/README.md.
- In-app: A empty panel mean 1.39 / max 9; B overlap before/forward/backward mean 1.00 / max 1 in the overlap, whole frame mean 0.57 / max 10; C sepia+opacity panel and its duplicate mean 0.75 / 0.83 (max ~115 on a one-pixel picture edge, export centres the picture 1 px differently in some sizes; not fixed).
- Screenshots: planning/app/shots/h1-*.png, results h1-results.json.

# UX-video-efficiency-measure-c
Agent: Claude (Sonnet 5.5)
Result: partial (measurement complete; the 25% target is missed, reduction work moved to queue/3435h4d-UX-video-efficiency-reduce.md)

## Journey status
No journey stage regressed; only harness scripts and docs changed this session.

## What
- cp2 (earlier commits 555bd1ee, 4a47c15c): fixture + test ids, all 12 jobs measured on the current build.
- cp3: baseline on the 1.6.6 dev build (dist-dev zip, built before 1.6.8 UI work; the 1.6.7 zip is not a baseline per the manager correction). `ux-click-count-old.mjs` extracts it to `%TEMP%\mm-1.6.6-base` and runs it with this repo's Electron on `resources/app.asar` (unpackaged, so MM_TEST_HOOKS work). `fresh.mjs` gained `opts.app`. The counter got text fallbacks for the old build (no test ids) and a real Filters-group path for job 9.
- cp4: table in docs/spec/2026-11-07-video-ux-efficiency.md section 10.

## Result table (old 1.6.6 / new develop)
1: 3/3 (by def), 2: 1/1, 3: 1/1, 4: 2/2, 5: 2/2, 6: 5/5, 7: 3/3, 8: 3/3, 9: 3/3 (approximate: matches an "About" button in the Filters group), 10: 2/2, 11: 4/4, 12: 2/2. Change: 0% on every job.
Evidence: planning/app/shots/ux-click-count-results-old.json and ux-click-count-results.json (console output of both runs as above).

## Tests
Harness-only change (.mjs under planning/app/checks); no src change, so no typecheck/unit tests were needed. Both counter runs completed with every job `measured` or `by definition`.

## Deviations / decisions
- Checkpoint 4's "change layouts and re-measure" was not done in this session: it changes defaults and shortcuts, so it is a separate task (follow-up file named above).
- Job 9 is approximate on both builds (see above); fixed by checkpoint 1 of the follow-up.

## Follow-ups
planning/queue/3435h4d-UX-video-efficiency-reduce.md

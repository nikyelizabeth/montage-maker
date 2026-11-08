# UX-video-efficiency-reduce-b

Agent: Claude
Result: done

## What / why
Goal: >= 30% fewer clicks than the corrected baseline (32), and a measured (not derived) job 9 baseline.

- CP1: re-measured job 9 on the real 1.6.6 build with `planning/app/checks/ux-click-count-old-scratch.mjs` (sets UX_BASELINE and a scratch results file; `ux-click-count-results-old.json` untouched). Job 9 on 1.6.6 = 4 clicks. Baseline total 32. Spec section 10 table and new 10.2 updated.
- CP2: `pickCategory(saved, applicable, kind)` (src/shared/inspector.ts), used by InspectorShell: with no saved tab and a clip selected the Inspector opens on Effects. Saved choices win; nothing removed. Test added in test/inspector.test.ts.
- CP3: not needed (22 <= 22).

## Tests
- `npm run typecheck`: no errors.
- `node --import ./test/ts-hooks.mjs --test test/inspector.test.ts test/uiReachability.test.ts test/commands.test.ts`: tests 37, pass 37, fail 0.
- `npm run build`: ok. Click counter on the rebuilt app: job 9 = 3 (tab9 "already shown"), job 11 = 2; total 22. 22/32 = 31.3% fewer (29.0% vs the old stored 31).
- Full `npm test` not run (small UI-default change; owner rule: full suite before the last commit of a stage, not this task).

## Deviations
- Counter: the inspector probe no longer clicks the "Media & Timing" tab (it saved a tab choice and masked the default); the Effects tab click is only counted when the tab was not already selected.

## Follow-ups
None.

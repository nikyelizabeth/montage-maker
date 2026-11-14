## STATE (updated 2026-11-14 by claude-opus)
Last commit: (this commit) check tags committed
Done: fix1 (check registry tags: lane B's tag edits + lib/check-stats.mjs were only in the working tree, planning/ is gitignored, so the clean release checkout had untagged files)
Next action: fix2 MTC full-frame test (test alone 20x), then fix3/4 qaUi file-level failures
Failing: test/qaUiHarnessTimeout.test.ts, test/ui/qaUi.test.ts, MTC registration test (per release log)
Files in progress (uncommitted): none of mine (runner/manager planning edits left alone)

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: FIX-R-1.6.11-release-tests
Release: 1.6.11
Lane: A
Overlap-ok: yes
Size: medium
Depends: QA-1.6.11b (done)
Owns: test/, planning/app/checks/ (tags only), src/main/** only where a test proves a real bug, planning/reports/
Must-not-touch: release scripts (planning/release-auto.ps1), master branch, native/ unless a test proves a native bug

## Goal
release-auto.ps1 for 1.6.11 stopped at npm test (log planning/logs/npm-test-1.6.11-20261114-094002.log; transcript planning/logs/release-1.6.11-20261114-093524.log). Nothing was pushed; master was restored. 4 failures (4907 tests, 4894 pass):
1. "every planning/app/checks/*.mjs has a // check: registry tag": untagged 162-qa-run.mjs, 162-qa2-run.mjs, 162-qa3-*.mjs ... These files exist on the merged tree; find why (present on develop? created after QA-1.6.11b?). Add the correct // check: tags (do not delete files).
2. "registration: Send MTC queues a full frame on the chosen output; lock cancels it" (stopped transport: one full frame, actual 0): reproduce on develop with the test alone 20x; fix the timing/race in the test or the code (planning/reports/FLAKY-CANDIDATES.md if timing-only, but the test must be made deterministic, not skipped).
3. test/qaUiHarnessTimeout.test.ts and 4. test/ui/qaUi.test.ts file-level failures: find the real error in the log (file-level âœ– = crash/timeout/port). Fix.
Then run the FULL npm test on develop twice in a row: 0 fail both times. Commit per fix. Result: done only then; the manager re-queues R-1.6.11.

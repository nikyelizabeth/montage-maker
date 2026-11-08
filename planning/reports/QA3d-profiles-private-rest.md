Task: QA3d-profiles-private-rest · Result: partial

Commit 026531c: decoy Library and Browser show empty states (blankBrowserSnapshot in shared/browser.ts, BrowserView catch, library store `unavailable` flag, LibraryView empty state, test in test/decoy.test.ts).
Checks: typecheck clean; full npm test 1689 tests, 0 fail; build OK.
In-app (planning/app/checks/162-qa3d-run.mjs): decoy Library/Browser empty states PASS (shots 162-qa3d-decoy-library.png, 162-qa3d-decoy-browser.png, looked at); real Library after decoy PASS; private-window download title "Private download" and no jobs.json leak PASS; historyClear/historyDelete refused inside the real private window PASS.
Not done: two profiles and hidden profile in-app (MM_PROFILES_TEST makes the app pick random DevTools ports, so lib/fresh.mjs cannot connect; needs a harness reading DevToolsActivePort and driving the picker). Studio switch keeping the Browser page: not checkable, musicStudio flag is off; covered by the unit test in test/qaFixes162.test.ts.

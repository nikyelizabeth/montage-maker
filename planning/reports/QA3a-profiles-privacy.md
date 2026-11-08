Task: QA3a-profiles-privacy · Result: partial (copy of planning/REPORT.md, in short)
Run: lock screen, decoy PIN, startup matrix (home/restore/workspace after restart), lock closing Player and Browser windows: all PASS, no leaks. Scripts planning/app/checks/162-qa3-{lock,startup,browser}.mjs; shots planning/app/shots/162-qa3-*.png.
Issue (low/medium, cosmetic): decoy Library/Browser views show "Loading…" forever instead of an empty state.
NOT done: two profiles, hidden profile in-app, private-window download title, history clear inside a private window, studio switch keeping the Browser page.
No commit; no tracked files changed.

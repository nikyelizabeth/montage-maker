# 3715c1a FIX: hardware insert ping in WASAPI shared mode

Agent: claude-opus
Result: partial (cp1-cp3 done; cp4 owner-attended Scarlett re-measure held: planning/queue-hold/3715c1c-HW-insert-ping-remeasure-shared-exclusive.md)
Journey status: no journey stage changed. The Music Studio hardware insert now refuses unstable round trips in shared mode instead of storing a wrong one.

The hardware insert ping now runs up to 5 times and keeps a value only when 3 pings agree within 1 sample. Otherwise it reports the spread and the number of silent pings, and recommends exclusive or ASIO. The ping row shows a shared-mode warning icon with a tooltip (shared Tooltip + Icon). The help page is updated. The device round-trip store is untouched, and there is no engine change.
Tests: hardwareInsert 8/8, hardwareInsertEditor 4/4, offlineHelp 3/3; typecheck clean; full npm test 6037 tests, 6027 pass, 0 fail, 10 skipped; build OK.
Commits: 216e53373 (cp1), 4b1427b6d (cp2), plus the cp3 commit (help, report, follow-ups).
Follow-ups: planning/queue/3715c1b-FIX-insert-editor-device-backend-rate.md (InsertStrip passes backend/rate, so the icon shows before the first ping; harness shots) + planning/queue/3715c1b1-UIREVIEW-3715c1b.md; planning/queue-hold/3715c1c (cp4).
Full report: planning/reports/3715c1a-FIX-hw-insert-ping-shared-mode.md.
Dirty paths on entry (not mine, not committed): planning/app/checks/ux-export-versions.mjs, many planning/app/shots/*.png and qa-ui/results.json, planning/design/UX-ORGANISATION-MAP.md, planning/reports/FLAKY-CANDIDATES.md, UI-FEATURE-INVENTORY.md, planning/roadmap/DEFERRED-FEATURES.md, deleted queue files (runner promotions).

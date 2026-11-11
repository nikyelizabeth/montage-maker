Status: queued
Model: sonnet
Id: FIX-QA-1.6.9d-browser-clicks-nightly-triage
Release: 1.6.9
Lane: A
Size: medium
Depends: QA-1.6.9d
Owns: src/main/browser*, src/main/ipcGuard.ts, src/renderer/src/components/Browser*, planning/app/checks/browser-real-clicks.mjs, planning/app/OsMouse.cs, planning/reports, docs/FLAKY.md
Must-not-touch: test/ui/baselines (no bulk refresh), security policy, native source
Tests: typecheck, browserLock tests, planning/app/checks/browser-real-clicks.mjs via hw.ps1

## Checkpoints
1. Diagnose: run browser-real-clicks.mjs, check WindowFromPoint/target class at the click point and per-monitor DPI conversion; add a pre-click assertion that fails loudly. Done when cause (harness vs product) is stated with output.
2. Fix the cause (product only if the click lands on the app window and still does nothing). Done when the check passes on primary and secondary display, menus expanded=true, All bookmarks target grows.
3. Triage nightly visual rows: render diffs for one row each of settings, player, convert, split in studio/hardware/gray themes; classify real regression vs stale baseline in report. Fix real regressions; stale baselines go to a separate reviewed task, never bulk. Done when classification table exists.
4. Re-run music-mirage/light 1366x768@150 once; record result. Track ASIO4ALL asio-probe crash as an issue in HANDOFF.

## Manager decisions
Neither failure is waived. Nightly matrix stays a binding gate. No baseline refresh without reviewed diffs.

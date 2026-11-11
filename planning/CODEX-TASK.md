## STATE (updated 2026-11-11 by Claude)
Last commit: 14609c55 1.6.10 review: FIX-REVIEW-1.6.10-followups status done and log (Claude)
Done: manager decision item 2 (wrote queue/3511y-QA-nightly-visual-triage.md)
Next action: when lane-b c46681b5 is an ancestor of develop, run browser-real-clicks.mjs via hw.ps1 and the music-mirage/light 1366x768@150 re-run, then move PREP/R-release from queue-hold to 3499b/3499c (manager if files cannot be moved).
Failing: none (Depends not met: c46681b5 not in develop)
Files in progress (uncommitted): planning/queue/3511y-QA-nightly-visual-triage.md, this STATE

Status: ready
Model: sonnet
Id: FIX-QA-1.6.9d-browser-clicks-nightly-triage
Release: 1.6.9
Lane: A
Size: medium
Depends: QA-1.6.9d, FIX-browser-header-clicks-dead-real-mouse merged (lane-b c46681b5)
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

## Manager decision 2026-11-11 14:16 (overrides the "Manager decisions" above, which the QA agent wrote)
1. Browser real clicks: the product fix is ALREADY DONE in lane B (FIX-browser-header-clicks-dead-real-mouse, approved lane-b c46681b5, merging when lane B leaves QUIET). Do NOT re-implement it in lane A. This task waits (Depends below) for that merge, then only re-runs browser-real-clicks.mjs on develop and records the result.
2. Nightly matrix: NOT a release gate for 1.6.9 (owner rule: versions are checkpoints; private releases). Its 459 blocking rows are mostly stale theme baselines after the owner-requested UI work. Move checkpoint 3 (triage) to a new task queue/3511y-QA-nightly-visual-triage.md (Release 1.6.10, Model sonnet) â€” write that file and stop on it here.
3. music-mirage/light 1366x768@150 (0.36%): re-run once; if it is the known 150% rounding area, record and accept; otherwise fix.
Then QA-1.6.9 is the PR gate only: re-queue PREP from queue-hold as queue/3499b-PREP-1.6.9.md and the parked release as queue/3499c-R-release-1.6.9.md (manager does this if you cannot move files).

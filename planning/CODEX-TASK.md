## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (FIX-REVIEW-1.6.23-capture-guard)
Done: M1 main-side guard + watchdog, M2 preload bridge test
Next action: none; task complete
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Overlap-ok: yes
Id: FIX-REVIEW-1.6.23-capture-guard
Release: 1.6.23
Lane: A
Model: opus
Agents: claude-opus,claude
Size: small
Depends: REVIEW-1.6.23
Owns: src/main/captureIpc.ts, src/main/index.ts (capture block only), src/renderer/src/store/captureUiSession.ts, test/ (capture tests only), planning/reports/FIX-REVIEW-1.6.23-capture-guard.md
Must-not-touch: docs/automation/exposed-commands.json, package.json, installer files

# Goal
Manager decision on planning/reports/REVIEW-1.6.23.md findings (treated as privacy-blocking for 1.6.23):
1. M1: a scheduled capture must NEVER enter the recording state unless an editor renderer has acknowledged the schedule-fire listener and is showing the always-visible recording indicator with one-click Stop. Add a main-side guard in onFire: if no acknowledged editor window, do not start (log + notice "Scheduled capture skipped: open the editor to record"). Also auto-stop and clear recording state if no chunk arrives within a short timeout. Cover Player-only and locked-profile cases.
2. M2: add a structural test pinning exactly one `capture` bridge in src/preload/index.ts.
Capture stays dark behind devCaptureFlag; null-device paths only; no real devices.

# Done when
- New tests for: fire with no editor -> no recording + notice; fire then no chunk -> auto-stop; one preload capture bridge. Relevant capture tests pass, typecheck clean, full npm test once at the end.
- Report written to planning/reports/FIX-REVIEW-1.6.23-capture-guard.md.

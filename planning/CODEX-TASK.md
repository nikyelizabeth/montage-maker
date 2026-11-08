## STATE (updated 2026-11-08 by claude)
Last commit: see git log (UX-qa-ui-high-triage-b)
Done: cp1 harness reachability, cp2 timings (smoke 236 s, pr 803 s), cp3 planning/reports/qa-ui-triage.md
Next action: none; follow-up queue/3444f9b-UX-qa-ui-a11y-studio-switch.md
Failing: none for this task (qa:ui itself reports 220 fails = stale baselines + 2 a11y findings)
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: UX-qa-ui-high-triage-b
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-qa-ui-high-triage
Owns: scripts/qa-ui/, planning/app/checks/qa-ui-harness.mjs, planning/reports/
Must-not-touch: native/, export pipeline, project data format, test/ui/baselines (refreshed only in 3444g)

## Goal
Finish checkpoints 3 and 4 of UX-qa-ui-high-triage. Checkpoints 1 (design-token lint) and 2 (axe label-content-name-mismatch, all 36 hits were `.home-search` / `.studio-bar-title`) are committed in c5c40c80.

## Checkpoints
1. Harness "not reachable" (84 `untested` rows in planning/app/shots/qa-ui/results.json): find which surfaces (video/music/combined/convert/split/jobs/browser) fail `s.go` at 1366x768 and why (nav helpers in planning/app/checks/qa-ui-harness.mjs lines 27-50; `app.ev(s.go, 15000)` at line 115). Fix the harness if it is the harness. Done when those surfaces get screenshots or the reason is written in the report.
2. Harness runtime: the last full run was killed at 90 min with 169 screenshots (5401 s). Time each stage (screenshots, axe at 60 s timeout, STABILIZE) and cut waste without dropping coverage. Done when a `--matrix=smoke` run and one full `pr` run finish, with timings in the report.
3. Re-run `npm run qa:ui` (via planning/hw.ps1) and write planning/reports/qa-ui-triage.md listing every visual diff over 2% (Home, Library, Settings, Profile, Player, Gallery) as "stale baseline - awaiting 3444g refresh" or "real board mismatch" with a reason. Never loosen the 2% limit.

## Manager decisions
- Never loosen thresholds. No baseline refresh here (3444g, after every screen has SIGNOFF PASS).
- Run the harness in the foreground with a timeout; no background processes at session end.

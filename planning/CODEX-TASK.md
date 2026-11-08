## STATE (updated 2026-11-08 by claude)
Last commit: 2505bcbe 1.6.8 QA: refresh profile @1920x1080@100 baselines
Done: cp1-cp5 (cause found, profile/settings baselines refreshed, report written)
Next action: follow-up 3446eb fixes the OS-cursor hover on 8 rows @1920x1080@150.
Failing: 8 medium visual rows (home/player/video @1920x1080@150), environmental hover
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: QA-1.6.8d-profile-visual-diffs
Release: 1.6.8
Lane: A
Size: medium
Depends: QA-1.6.8c-clean-baselines-gate
Owns: src/renderer (profile/settings/convert/player only if a real regression), test/ui/baselines (only deliberate rows), planning/reports
Must-not-touch: scripts/, runner scripts, planning/reports/fidelity/SIGNOFF.md

# Goal
QA-1.6.8c (planning/reports/QA-1.6.8c.md) ran the pr matrix on clean baselines: 1 high (profile-light-1366x768@100, 2.62% > 2%) and 14 medium visual failures (profile @100/@150, settings @100 borderline, convert-light/hc @150, player-mirage @150). Release is blocked until 0 critical/high.

## Checkpoints
1. Run `npm run qa:ui -- --only` for profile-light-1366x768@100 (see c71c7cb9 for the option) and read the actual/diff images under the qa-ui output; say what differs (layout shift from shared Dialog 15b2c7c9, dynamic text/date, scrollbar, focus ring). Done when the cause is written in the report.
2. If a real regression: fix in src/renderer and re-shoot. If stale baseline from the intended shared-Dialog change: refresh only those rows with `--update-baselines`, commit only rows touched, then `node planning/app/restore-baselines.mjs`. If non-deterministic (differs run to run): fix the source of dynamic content in the harness fixture; never widen limits.
3. Same for convert-light/hc @150 and player-mirage @150 (bottom-right region).
4. `npm run build`, pr matrix via background `npm run qa:ui` + `node planning/app/wait-qa-ui.mjs <ISO>`. Done when 0 critical/high and failures reduced to 0 or documented mediums.
5. Report planning/reports/QA-1.6.8d.md, commit with `git add -f`.

## Manager decisions
- Do not refresh baselines without a stated cause. Keep thresholds unchanged.

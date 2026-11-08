## STATE (updated 2026-11-08 by claude)
Last commit: see git log (QA-1.6.8c report)
Done: cp1-cp5 (restore clean, baseline log check, pr matrix, report)
Next action: none; follow-up 3446e-QA-1.6.8d-profile-visual-diffs queued
Failing: qa:ui pr: profile-light-1366x768@100 high (2.62%), 14 medium visual
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: QA-1.6.8c-clean-baselines-gate
Release: 1.6.8
Lane: A
Size: small
Depends: QA-1.6.8b
Owns: test/ui/baselines (restore only), planning/reports
Must-not-touch: src/, scripts/, runner scripts, planning/reports/fidelity/SIGNOFF.md

# Goal
QA-1.6.8-fixes (3446b) ran `--update-baselines`, which rewrote many unrelated baselines in the working tree and left them uncommitted. Any qa:ui run since then compares against those rewritten files, so a PASS is not trustworthy. Restore the committed baselines and run the release gate cleanly.

## Checkpoints
1. `node planning/app/restore-baselines.mjs`. Done when it prints "0 mismatches, 0 still differ" (exit 0). If it exits 1, report the paths and stop with Status: blocked.
2. Check that no commit since c71c7cb9 (inclusive of QA-1.6.8b's commits) changed baselines other than the profile-*/settings-* @150 rows that 3446b committed on purpose: `git log --stat c71c7cb9~1..HEAD -- test/ui/baselines`. List any other baseline file committed and treat it as a high finding (it needs a manager-signed UI change).
3. `npm run build`, then the pr matrix per CURRENT-RULES "qa:ui pr matrix is longer than the 10-minute Bash limit": start `npm run qa:ui` with run_in_background, then call `node planning/app/wait-qa-ui.mjs <ISO start>` in the foreground until "finished". Do NOT pass --update-baselines.
4. Copy the qa-ui report summary + all failing rows into planning/reports/QA-1.6.8c.md. Done when the pr matrix shows 0 critical/high (5 medium untested are expected). Any high: describe it with the row detail; if it is `launch 1920x1080@150` again, it is no longer a flake â€” investigate (does the app open the dev "UI library gallery" instead of the project at that size/scale?) and fix or queue `3446e-...`.
5. Commit the report (`git add -f`) and planning/reports/restore-baselines.md.

Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole.

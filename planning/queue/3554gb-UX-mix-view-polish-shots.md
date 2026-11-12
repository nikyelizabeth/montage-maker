# Task

Status: queued
Model: sonnet
Id: UX-mix-view-polish-shots
Release: 1.6.10 (manager 2026-11-12 00:15: moved out of the 1.6.9 cut)
Lane: A
Size: small
Depends: UX-mix-view-polish
Owns: planning/reports/fidelity/music-mix-*.png, planning/reports/fidelity/music-mix.png, planning/reports/UX-mix-view-polish.md, planning/app/checks/ux-music-mix-shot*.mjs (only if the check needs a fix for the new knob/master markup)
Must-not-touch: native/, mixer data model, project format, planning/CODEX-TASK.md (manager file)

# Goal
Remainder of UX-mix-view-polish checkpoint 3 that the parent could not run (agent session has no `powershell -File` / hardware lock):
the in-app screenshots of the Music Mix view after the pan knob (commit d751f13d) and master strip + meter groove (commit 9b150b10) changes.

## Checkpoints
1. Shoot mirage, light and hc at 1440x900 and 1366x768 through the hardware runner (`planning/hw.ps1 check planning/app/checks/ux-music-mix-shot.mjs` and `-1366.mjs`, as the lock rules require). Done when all six PNGs are in planning/reports/fidelity/ and the harness reports 5/5 PASS each.
2. Verify the meter gradient: the fixture must show a level high enough that the green-amber-red gradient is visible on a strip meter; if the fixture has no level, add a level to the check (not to the app) and say so. Done when the screenshot shows the gradient.
3. `npm run fidelity:compose -- planning/designs/concept/MixerV2.png <shot> planning/reports/fidelity/music-mix.png`, `git add -f` the new PNGs and the report, update planning/reports/UX-mix-view-polish.md with the shot paths and the real harness output, commit `(Claude)`.

## Manager decisions (already made by the parent session)
- Master M/S is NOT built: the model has no master mute/solo field and the mixer data model must not change in this task. Keep it off the Master strip; list it as a follow-up for a model task.
- Master "Out" row is NOT added (no real data), same as the parent.
- Pan knob keyboard path commits per step (onEnd after each key), because useGesture only commits on endPan.
- Master insert chips reuse stripChips with `master.inserts`; there is no master insert editor in this task.

## Commit rule
Run `npm run typecheck`; run the focused tests only if a check file changed. Full `npm test` already passed at parent commit 9b150b10 (2952 tests, 2951 pass, 0 fail, 1 skipped), so do not rerun it unless code changes.

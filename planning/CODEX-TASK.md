## STATE (updated 2026-11-12 by claude)
Last commit: (checkpoint 1 commit pending; parent 052fae22)
Done: cp1 (6 functions back to baseline; health:check OK; typecheck clean; 82 targeted tests pass; docs:map regenerated)
Next action: cp2 diagnose profile-hc-1920x1080 @100/@150 diff vs baseline (profile page, high-contrast theme).
Failing: qa:ui pr profile-hc rows and browser real-click row (not yet diagnosed this task)
Files in progress (uncommitted): none after cp1 commit (test/j2kProbe.scratch.test.ts is a pre-existing untracked file, not mine)

Status: ready
Model: sonnet
Id: FIX-QA-1.6.9e-health-profile-hc
Release: 1.6.9
Lane: A
Size: medium
Depends: QA-1.6.9e
Owns: src/main/render.ts, src/main/estimate.ts, src/main/jobs.ts, src/shared/audioProtocol.ts, src/renderer/src/components/ExportSetup.tsx, src/renderer/src/components/music/AudioDeviceSetup.tsx, planning/reports, planning/CODEX-LOG.md, planning/CODEX-TASK.md, docs/MAP.md
Must-not-touch: security policy, native source, encryption, test/ui/baselines unless a manager-signed profile change
Tests: typecheck, tests covering the touched files, health:check, qa:ui (profile rows only, via the pr matrix harness if a subset flag exists)

## Checkpoints
1. Bring the 6 functions listed in planning/reports/QA-1.6.9e.md back to baseline complexity (extract helpers, no behaviour change). Done when `npm run health:check` prints no FAIL and the touched tests pass.
2. Diagnose profile-hc-1920x1080 @100/@150 (4.3-4.5%): diff against the baseline image, decide stale baseline vs regression (high-contrast theme must stay readable). Fix the regression, or if it is a deliberate signed change refresh only those rows and run restore-baselines. Done when the row passes.
3. Re-run the browser real-clicks driver alone with full output; if all sub-checks are true and the row still fails, fix the harness result parsing. Done when the row passes.
4. Look at music-*-1366x768@100 and profile mirage/light diffs (medium); fix if cheap.

## Manager decisions
No gate weakening: do not run `health:check --update` to hide the regression. Behaviour-preserving refactors only.

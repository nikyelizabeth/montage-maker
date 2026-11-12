## STATE (updated 2026-11-12 by claude)
Last commit: e93258cb FIX-QA-1.6.9e cp1: six functions back to baseline complexity (Claude)
Done: cp1 (health:check OK); cp2 diagnosed (Home Today card gains an f1 row; no baseline changed)
Next action: queue/3498a2b: find why f1 gets a Today row, make it deterministic or sign a Home-row refresh, then the browser real-clicks driver row.
Failing: qa:ui pr Home-based visual rows (mirage/light/hc @1920) and the browser real-click row
Files in progress (uncommitted): report, CODEX-LOG line, queue/3498a2b (committed next); test/j2kProbe.scratch.test.ts is a pre-existing untracked file, not mine

Status: done
Output: e93258cb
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

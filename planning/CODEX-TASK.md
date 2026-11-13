## STATE (updated 2026-11-13 by Claude)
Last commit: (this commit) infra: test temp cleanup + weekly prune of our own temp dirs (Claude)
Done: harness cleanup (fresh/profiles/qa-ui), weekly prune + tests, docs, real prune run (21.5 GB freed), full npm test 4369 pass/0 fail
Next action: manager runs a top-level %TEMP% size survey for the ~100 GB not under our prefixes (shell was refused here)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Agents: claude
Id: TEST-temp-cleanup
Release: 1.6.11
Lane: A
Size: small
Owns: planning/app/checks/lib/fresh.mjs, planning/app/checks/lib/profiles.mjs, scripts/qa-ui/run.mjs, scripts/maintenance/check.mjs, scripts/maintenance/lib.mjs, docs/MAINTENANCE.md, test/maintenance.test.ts

## Goal
The owner's %LOCALAPPDATA%\Temp is 125.8 GB with ~67,000 entries. Our test harness (fresh profiles, qa:ui runs, export/render work dirs, native test output, electron-builder, npm) is the likely main source. Find what we leave behind and stop it.

1. Survey (read-only): in PowerShell list top-level Temp entries created by our tools (name patterns used in planning/app/checks/lib, scripts/qa-ui, src/main makeWorkDir / test hooks, native tests, electron-builder) with counts and total size; put the table in the report. Never print or copy file contents.
2. Fix the leaks: every harness/test that creates a temp dir removes it at the end (try/finally), also on failure; isolated test profiles are deleted after the run.
3. Maintenance: add a safe prune to the weekly MAINT (`npm run maint:check`): delete ONLY our own temp dirs (exact known prefixes) older than 48 h and not owned by a live process (reuse the existing run-folder owner check). Never touch other apps' temp files or real user data, profiles or keys.
4. Tests for the prune rules (prefix match, age, live owner kept). Full `npm test`. Commit "infra: test temp cleanup + weekly prune of our own temp dirs (Claude)". Report planning/reports/TEST-temp-cleanup.md with before/after sizes.

## Rules
No visible app windows (hidden mode if a check must run). Do not delete anything outside the exact prefixes; report unknown big items to the manager instead.

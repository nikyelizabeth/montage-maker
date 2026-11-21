## STATE (updated 2026-11-21 by Claude)
Last commit: 42d8e2af4 (this task's commit follows)
Done: checkpoints 1-3 (audit, justified no-op, health check)
Next action: none, task done
Failing: none
Files in progress (uncommitted): docs/DEBT.md, planning/CODEX-TASK.md, planning/reports/M87-debt-D.md, planning/CODEX-LOG.md

# Task: 1.8.7 slice D - import validation debt re-audit (M87-debt-D)

Status: done
Model: sonnet
Id: M87-debt-D
Release: 1.8.7
Lane: A
Size: small
Depends: M87-AE2-soak
Owns: src/shared/music/ import validation, related test/, docs/DEBT.md, docs/FLAGS.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts plus the import adversarial tests; npm run health:check; npm test and npm run build once before the last commit
Output: commit sha(s) or a justified no-op recorded in the report

Preservation: MT-1, D-007. Binding acceptance: planning/roadmap/drafts/1.8.7/508058-debt-D.md lines 16-37 and 00-overview.md lines 31-41 and docs/DEBT.md D-007.

## Goal and acceptance
Re-audit input-validation duplication introduced by the bounded import and scheduling work. Preserve validation order, caps and every rejection fixture. Done when a small, evidenced cleanup keeps the health check and the adversarial tests unchanged, or a justified no-op is recorded. No new parser framework and no refactor for its own sake.

Journey: J1 (infrastructure); preserves every passing journey.

## Numbered checkpoints
1. Audit the validation paths for duplication with file:line evidence. Done when each candidate is listed or ruled out.
2. Make only the evidenced cleanup, or record the no-op. Done when the adversarial tests pass with output quoted.
3. Health check; commit `1.8.7 music: M87-debt-D ... (Claude)` or record the no-op. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Keep every rejection fixture and cap unchanged.

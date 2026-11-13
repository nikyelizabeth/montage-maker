# Task (PROPOSED — not queued; needs owner "yes" on planning/roadmap/FOUNDATIONS-MILESTONE.md, then manager places it)

Status: proposed
Model: opus
Agents: claude-opus
Id: FS1z-stage1-exit-evidence
Release: Foundations Stage 1 exit (private)
Lane: A
Size: small
Depends: none (FC1–FC6 done)
Owns: src/shared/montage/migrate.ts (unknown top-level passthrough only), test/foundations/projectCompatibility.test.ts, planning/adr/ADR-002-platform-boundaries.md (status line), planning/replan/SCORECARD*.md (Architecture / Quality-recovery rows), planning/reports/FS1z-stage1-exit-evidence.md, docs/HANDOFF.md
Must-not-touch: encryption/keyring code, RT audio thread, stable checkout/data, export defaults
Tests: test/foundations/*.test.ts; npm run typecheck; J1 --protected; test:rt (QUIET only); full npm test before last commit

# Goal
Close the four open Stage 1 exit gaps listed in FOUNDATIONS-MILESTONE.md §1.

## Size / risk · adapter · rollback
Small · High if the passthrough corrupts a project. Adapter: unknown top-level keys kept in a passthrough bag and written back on save; a key colliding with a known field → open read-only (never drop). Rollback: revert the commit; the bag is additive so files stay openable in older builds.

## Checkpoints
1. FC1a: unknown top-level fields survive open → save → reopen. Done when `projectCompatibility.test.ts` asserts `futureTopLevel` retained (flip lines 109/113) and passes; music/security contract fields unchanged.
2. J1 `--protected` journey. Done when PASS output quoted (if it cannot run: `partial`, never claimed).
3. `test:rt` under QUIET (create planning/QUIET, write FINISHED into it after). Done when PASS quoted; a run during other lane builds is "contaminated", re-run.
4. Kill-during-record and kill-during-encryption-migration: list existing tests as release-gate evidence, or add the missing fixture. Done when the evidence list in the report names test files + pass counts.
5. ADR-002 marked ACCEPTED (paper) only if the manager has accepted it — otherwise list as open; scorecard rows updated with artifact paths. Done when report table has all six exit criteria with artifacts.

## Go/no-go
All six FOUNDATIONS-PLAN §2 exit criteria have artifacts → Stage 1 exited, S2 tasks may be placed.

## Manager decisions already made
- Passthrough over read-only-always (keeps data, keeps editing). Collision → read-only.
- No new recovery design: reuse UX-never-lose-work snapshots module.

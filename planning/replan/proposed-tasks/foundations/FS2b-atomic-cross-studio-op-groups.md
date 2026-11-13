# Task (PROPOSED — not queued; needs owner "yes" on planning/roadmap/FOUNDATIONS-MILESTONE.md, then manager places it)

Status: proposed
Model: opus
Agents: claude-opus
Id: FS2b-atomic-cross-studio-op-groups
Release: Foundations Stage 2 (private)
Lane: A
Size: medium
Depends: FS1z-stage1-exit-evidence
Owns: undo/history module(s) named in docs/MAP.md (manager confirms paths), Music Video edit call sites, test/opGroups.test.ts, planning/reports/FS2b-atomic-cross-studio-op-groups.md
Must-not-touch: capture journal (stays separate from undo — ADR-002), RT audio thread, project file format
Tests: new test/opGroups.test.ts; existing music/video undo tests; npm run typecheck

# Goal
A cross-studio edit (e.g. Music Video change touching music + video) is one atomic undo step; a failing group leaves the project unchanged.

## Size / risk · adapter · rollback
Medium · Medium (undo regressions). Adapter: `beginGroup/endGroup` (or `runGroup(fn)`) on the existing immer history; no new transaction engine. Rollback: call sites revert to individual ops.

## Checkpoints
1. Read the history contract; list cross-studio edit paths. Done when report table exists.
2. Group API + tests (commit, nested, throw mid-group → rollback). Done when tests pass.
3. Wire Music Video cross-studio edits. Done when one Ctrl+Z undoes the whole edit (unit test) and existing undo suites pass.
4. Failure injection: throw inside a group from a real call site. Done when project deep-equals pre-edit state.

## Go/no-go
One undo per cross-studio edit; undo/redo suites unchanged; no new TX engine.

## Manager decisions already made
- Capture/performance journal is not merged into undo.

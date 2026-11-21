# Task: 1.8.7 slice C - scoring hit points and downbeat suggestions (M87-scoring-hitpoints)

Status: queued
Model: sonnet
Id: M87-scoring-hitpoints
Release: 1.8.7
Lane: A
Size: small
Depends: M87-tempo-ramps
Owns: src/shared/music/, src/shared/ common markers, src/renderer/src/components/ scoring panel, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the hit point fixture tests; npm test and npm run build once before the last commit
Output: commit sha(s), report with rational-fps and VFR fixture output, screenshot paths

Preservation: MS-9. Binding acceptance: planning/roadmap/drafts/1.8.7/508041-scoring-hitpoints.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Reuse Combined shared markers and cuts to derive hit points, and preview tempo suggestions that land on downbeats. Only validated, undoable operations apply after preview. Done when rational-fps and VFR timing fixtures locate the expected hit points, suggestions report residual error, and accepting, rejecting and undoing preserve video edits and project identity.

Journey: J4 (MS-9), J1 infrastructure; preserves every passing journey.

## Numbered checkpoints
1. Audit the shared markers and cut model and the Combined timing. Record the rational-fps and VFR cases. Done when recorded.
2. Implement hit point derivation and downbeat suggestions as previewable operations with fixtures. Done when output is quoted.
3. Accept, reject and undo checks on video edits; commit `1.8.7 music: M87-scoring-hitpoints ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Suggestions never apply without an explicit accept; all changes are undoable operations.
- Tests never read planning/ files.

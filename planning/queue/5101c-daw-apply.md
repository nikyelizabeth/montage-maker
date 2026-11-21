# Task: 1.8.7 slice D - apply an import as one undoable plan (M87-daw-apply)

Status: queued
Model: sonnet
Id: M87-daw-apply
Release: 1.8.7
Lane: A
Size: small
Depends: M87-daw-parse
Owns: src/main/ import jobs and media access adapters, src/shared/music/ import operations, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the import apply tests; npm test and npm run build once before the last commit
Output: commit sha(s), report with counts, rollback and protected-output test output

Preservation: SW-5. Binding acceptance: planning/roadmap/drafts/1.8.7/508053-daw-apply.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Preview the import, relink referenced media through the broker, and apply one undoable plan without altering the source. FL Studio and Logic use stems and MIDI only. Other open or documented formats only after specification and licence evidence. Done when counts, timing and markers match the fixture, missing assets, plugins, effects and automation are reported explicitly, cancel writes nothing, failures roll back atomically, and protected output stays encrypted.

Journey: J1 (SW-5); preserves every passing journey.

## Numbered checkpoints
1. Audit the job and media-access adapters and the operations and undo model. Record the broker path and the rollback point. Done when recorded.
2. Implement preview, relink and one-step apply with fixtures for counts, markers, cancel, atomic rollback and protected output. Done when output is quoted.
3. Commit `1.8.7 music: M87-daw-apply ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Source files are never changed; protected output is never written as plaintext.
- Tests never read planning/ files.

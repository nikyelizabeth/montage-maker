# Task: 1.8.7 slice B - session clip and scene grid model (M87-launcher-model)

Status: queued
Model: sonnet
Id: M87-launcher-model
Release: 1.8.7
Lane: A
Size: small
Depends: M87-instrument-browser
Owns: src/shared/music/ launcher model and commands, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the new launcher model test; npm test and npm run build once before the last commit
Output: commit sha(s), report with test output

Preservation: MS-2. Binding acceptance: planning/roadmap/drafts/1.8.7/508024-launcher-model.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Add the session clip and scene grid model using existing arrangement and MIDI ids and the operation history; no second song container. Done when audio and MIDI slots and scenes round-trip with stable ids and source references, unknown fields survive, undo and redo work, and invalid, cyclic and oversized inputs are tested.

Journey: J1 (MS-2); infrastructure preserves every passing journey.

## Numbered checkpoints
1. Audit src/shared/music/model.ts for the arrangement and MIDI ids and the operation history. Record the slot and scene shape and the size caps. Done when recorded in the report.
2. Implement the grid model and commands with fixtures for round trip, unknown fields, undo/redo, invalid, cyclic and oversized input. Done when the tests pass with output quoted.
3. Typecheck, full test and build; commit `1.8.7 music: M87-launcher-model ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Reuse the music model and operations; add no second song container.
- Tests never read planning/ files.

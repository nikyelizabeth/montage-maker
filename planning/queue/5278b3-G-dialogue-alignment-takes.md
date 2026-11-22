# Task

Status: queued
Model: sonnet
Id: G-dialogue-alignment-takes
Release: 1.8.11d
Lane: A
Size: medium
Owns: src/main/ alignment adapter over the existing Whisper/Silero pack (new files); src/shared/ alignment result types; src/renderer/src/ take manager additions; test/ alignment tests with stubbed model; docs/help/audio/dialogue-takes.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; model pack licences/defaults
Tests: npm run typecheck; new test/dialogueAlign*.test.ts (stub model); real-model check only with the manager's OK; npm test + build before last commit
Depends: G-dialogue-database; Whisper/Silero recognition pack present, else `waiting`
Output: commit SHA(s) + planning/reports/G-dialogue-alignment-takes.md

## Goal
Align recorded takes to database lines (Whisper transcript + script alignment, local only), score each take, manage takes per line reusing the 1.8.9 ADR take model (select/comp/reject, notes). Lip-sync data is later (DEFERRED row, no code). Addendum row: G2 script alignment via Whisper, take management reusing ADR.

## Numbered checkpoints
1. Audit (shared).
2. Alignment. Done when: stubbed-model tests place lines within a stated tolerance on a fixture; unmatched/extra speech is reported, never silently dropped; runs as a cancellable job; protected takes are decoded through media access with no plaintext temp.
3. Takes UI. Done when: line row shows takes with select/reject/note, undo names reuse ADR wording, keyboard walk, all themes once.
4. Verify and commit (shared). Add DEFERRED-FEATURES row for lip-sync data.

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

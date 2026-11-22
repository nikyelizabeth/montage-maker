# Task

Status: queued
Model: sonnet
Id: G-asset-validation
Release: 1.8.11c
Lane: A
Size: medium
Owns: src/shared/ game validation rules (new); src/main/ validation runner (new); src/renderer/src/ validation panel; test/ validation tests; docs/help/audio/game-validation.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; library schema
Tests: npm run typecheck; new test/gameValidation*.test.ts; npm test + build before last commit
Depends: G-batch-export
Output: commit SHA(s) + planning/reports/G-asset-validation.md

## Goal
Validate a game asset set before export and after: allowed formats/sample rates/channels, true-peak and LUFS windows (loudnessPresets), duration limits, naming rules per preset, missing/unreadable files, duplicate content (mediaDuplicates), loop points inside file length. Textures only as a rule slot that activates once Image Studio assets exist (no new texture code). Addendum row: G1 asset validation.

## Numbered checkpoints
1. Audit (shared).
2. Rules + runner. Done when: each rule returns severity + asset id + fix hint; fixtures with one violation per rule are each caught and a clean set passes; validation runs as a cancellable job, reads protected assets only through media access (no plaintext temp); results are not stored outside the project.
3. Panel + command. Done when: panel lists findings with jump-to-asset, "validate before export" option blocks export on errors only after explicit override choice; keyboard walk and all themes checked once.
4. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

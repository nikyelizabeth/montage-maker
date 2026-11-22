# Task

Status: queued
Model: sonnet
Id: G-dialogue-bank-export
Release: 1.8.11d
Lane: A
Size: medium
Owns: src/main/ dialogue bank export (new, uses G-batch-export + engine profiles); src/shared/ bank manifest; src/renderer/src/ export section additions; test/ bank export tests; docs/help/audio/dialogue-bank.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; new test/dialogueBank*.test.ts; npm test + build before last commit
Depends: G-dialogue-alignment-takes, G-engine-profiles; localization 1.8.11/1.8.11b present for the language part, else export single language only and note it
Output: commit SHA(s) + planning/reports/G-dialogue-bank-export.md

## Goal
Export a dialogue bank: selected takes per line/character/language, one file per line with stable ids in the filename, bank manifest (line id, character, text, language, duration, loudness, subtitle timing from captions 1.8.3) in an open JSON schema, per-language folders via localization variations. Addendum row: G2 dialogue bank export + localization/subtitle timing.

## Numbered checkpoints
1. Audit (shared).
2. Export. Done when: 200-line two-language fixture exports with manifest matching files by hash; lines without a selected take are listed, not exported; subtitle timing matches caption times within one frame; frozen export unaffected by later edits.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

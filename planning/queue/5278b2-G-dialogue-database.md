# Task

Status: queued
Model: sonnet
Id: G-dialogue-database
Release: 1.8.11d
Lane: A
Size: medium
Owns: src/shared/ dialogue model (new); src/main/ dialogue store adapter (encrypted, project-owned); src/renderer/src/ dialogue database panel; test/ dialogue model tests; docs/help/audio/dialogue.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; project envelope format
Tests: npm run typecheck; new test/dialogueModel*.test.ts; npm test + build before last commit
Depends: QA-1.8.11c done; 1.8.9 ADR/cue sheets present, else `waiting`
Output: commit SHA(s) + planning/reports/G-dialogue-database.md

## Goal
Character line database: characters, lines (id, text, context, status, line-level notes, pronunciation notes), import from CSV/spreadsheet script, linked to takes (ADR) and localization variations. Stored inside the project (encrypted with it), no second store. Addendum row: G2 dialogue/voice production (character line database, pronunciation notes).

## Numbered checkpoints
1. Audit (shared).
2. Model + import. Done when: CSV import with 1000 lines preserves ids/order, hostile CSV (formula injection, huge cells, BOM, odd encodings) is rejected or sanitised with tests; undo is one step; protected project stores nothing outside the envelope.
3. Panel. Done when: filter by character/status, bulk edit, keyboard walk, Ctrl K entries, all themes once.
4. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

# Task

Status: queued
Model: sonnet
Id: G-adaptive-export
Release: 1.8.11e
Lane: A
Size: medium
Owns: src/main/ adaptive export (uses G-batch-export + stemVariants); src/shared/ export manifest additions; src/renderer/src/ export section; test/ export tests; docs/help/audio/adaptive-export.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; new test/adaptiveExport*.test.ts; npm test + build before last commit
Depends: G-adaptive-model, G-batch-export
Output: commit SHA(s) + planning/reports/G-adaptive-export.md

## Goal
Export stems per state and the transition-definition JSON (the open format from G-adaptive-model) into an engine profile folder; stems are sample-aligned to the bar grid so engine-side quantised transitions work; loop points written per G1. Addendum row: G3 export of stems + transition definitions.

## Numbered checkpoints
1. Audit (shared).
2. Export. Done when: exported stem lengths are exact multiples of the bar length on a fixture; definition JSON validates against the schema and references only exported files (hash check); re-importing the definition into Mirage round-trips; protected project export follows the explicit export confirmation, no plaintext temp.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

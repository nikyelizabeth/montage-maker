# Task

Status: queued
Model: sonnet
Id: L-language-model
Release: 1.8.11
Lane: A
Size: small
Owns: src/shared/ existing variation schema/commands; src/main/ existing project serializer; test/ language fixtures; docs/spec/localization.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; new model tests; test/projectFile.test.ts; current variation/migration tests
Depends: L-audit-contract
Output: commit SHA(s) + planning/reports/L-language-model.md

## Goal
Extend linked variations with language metadata, source-language relation and per-item overrides. Preserve unrelated variation kinds, originals and unknown fields. Reuse current format/version/atomic-backup rules; no database adoption. Journey: J4 stage 5.

## Numbered checkpoints
1. Audit (shared).
2. Model. Done when: create en/fr/ar, edit an override, undo/redo and reopen with identical hashes; invalid/cyclic/dangling references rejected; old-project compatibility, newer-version refusal, interrupted migration, encrypted backup and an actual restore pass.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding). Production conversion of existing data needs G-MIGRATE; without it additive fields only.

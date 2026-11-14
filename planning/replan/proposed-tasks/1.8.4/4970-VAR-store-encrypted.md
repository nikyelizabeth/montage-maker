# Task

Status: queued
Model: sonnet
Id: VAR-store-encrypted
Release: 1.8.4
Lane: A
Size: medium
Depends: VAR-core-resolver
Owns: src/main/projectFile.ts and src/main/projects.ts (additive fields only), src/shared/project.ts (optional fields), test/variationsStore.test.ts
Must-not-touch: stable checkout/data, crypto.ts/keyring.ts/kdf.ts internals, native/
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/variationsStore.test.ts plus the existing project-file/migration tests that cover the touched code
Output: commit sha
Security: protected projects (encryption, profile isolation, hidden/decoy)

## Goal
Persist variations inside the existing project file as additive optional fields: save/load, snapshots and rolling backups include them, sources shared by reference, nothing plaintext for protected projects, old projects open unchanged, new projects with variations open read-safe in older builds as far as PQ-2 unknown-field preservation allows (document the downgrade behaviour).

## Numbered checkpoints
1. Read/write. Done when a project with 3 variations saves and reloads identical (test) and an old project loads with zero variations and no diff on re-save.
2. Protected + snapshots. Done when tests show an encrypted project's variations are sealed at rest, snapshots/backups carry them, restore returns them, and a kill during save leaves the previous good file (existing atomic-write path reused).
3. Downgrade/unknown fields. Done when a test opens a variations project through the previous-version loader and unknown fields survive.
4. Commit. Done when targeted tests pass, MAP/contract docs updated.

## Manager decisions
No production migration; additive only; reuse atomic write + backup-before-save.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: after tests pass commit on develop as "1.8.4 Variations: VAR-store-encrypted ... (Claude)"; update STATE before commit/stop.

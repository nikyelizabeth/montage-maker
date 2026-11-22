# Task

Status: queued
Model: sonnet
Id: G-audit-contract
Release: 1.8.11c
Lane: A
Size: small
Owns: src/shared/gameMetadata.ts (extend only); test/gameMetadata*.test.ts; docs/ game-audio contract notes; planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; native RT audio protocol
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/gameMetadata*.test.ts; docs:map:check
Depends: 3591g done; 5277zx QA-1.8.11b done
Output: commit SHA(s) + planning/reports/G-audit-contract.md

## Goal
Audit what Game Audio already has (gameMetadata.ts, loopFind, loudnessPresets, stemVariants, sendTo, jobs, ADR/Foley from 1.8.9) and fix ONE contract for G1-G3: asset manifest (`schemaVersion`, asset id, engine-relative path, sample rate, channels, bit depth, LUFS/peak, loop points, variation recipe, tags) as an extension of GameMetadata. Maps to addendum rows: G1 batch exports (contract part), asset validation (contract part).

## Numbered checkpoints
1. Audit (shared). Done when the report lists every reuse symbol and every Depends item present or missing.
2. Manifest contract. Done when: manifest types + `problem()` validator + clean reader exist in gameMetadata.ts; older projects/unknown fields round-trip unchanged; newer schemaVersion opens read-only; tests cover valid, hostile (huge arrays, path traversal `..`, drive letters, reserved Windows names) and migrate-backup cases.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

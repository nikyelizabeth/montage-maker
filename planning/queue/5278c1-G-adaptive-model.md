# Task

Status: queued
Model: sonnet
Id: G-adaptive-model
Release: 1.8.11e
Lane: A
Size: medium
Owns: src/shared/ adaptive music model + JSON schema (new, pure); test/ adaptive model tests; docs/ adaptive-music format spec (new file)
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; native RT audio protocol; project envelope format
Tests: npm run typecheck; new test/adaptiveMusicModel*.test.ts; docs:map:check
Depends: QA-1.8.11d done; clip launcher (1.8.7) and linked variations (1.8.4) present, else `waiting`
Output: commit SHA(s) + planning/reports/G-adaptive-model.md

## Goal
Pure data model and open JSON format for interactive soundtracks: states (exploration/combat/boss...), clips/stems per state, transition rules (next beat / bar / marker, crossfade length and curve, stinger), parameters (intensity 0-1), tempo/meter map. Documented schema with `schemaVersion`; reuses the clip-launcher quantization and tempo map. Addendum row: G3 interactive soundtrack designer (model + format).

## Numbered checkpoints
1. Audit (shared).
2. Model. Done when: validator rejects cycles without a path out, missing clips, non-finite times, oversized graphs; round-trip and golden JSON tests; unknown fields preserved; newer schema opens read-only; format doc written with an example for each engine-neutral use.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

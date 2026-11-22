# Task

Status: queued
Model: sonnet
Id: G-sfx-variations
Release: 1.8.11c
Lane: A
Size: medium
Owns: src/shared/ sfx variation recipe (new); src/main/ variant renderer (new, offline); src/renderer/src/ variation generator panel; test/ variation tests; docs/help/audio/sfx-variations.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; native RT audio protocol
Tests: npm run typecheck; new test/sfxVariations*.test.ts; npm test + build before last commit
Depends: G-batch-export; universal modulation randomisation (R12b-EP2) present, else stop `waiting`
Output: commit SHA(s) + planning/reports/G-sfx-variations.md

## Goal
SFX variation generator: from one source (or layered sources) generate N variants by random ranges for pitch, volume, layer choice, transient/attack trim, start offset and tail; deterministic per seed; batch-rendered into a variant bank and exported through G-batch-export. Addendum row: G1 SFX variation generator.

## Numbered checkpoints
1. Audit (shared).
2. Recipe + render. Done when: same seed + recipe gives bit-identical files (hash test); different seeds differ; ranges are clamped and validated; 64-variant bank renders offline in a cancellable job; recipe (source hashes, seed, ranges, version) is stored in the manifest AND files exist; no audio service started for video-only.
3. Panel. Done when: generator panel (Primary: source, count, seed; Advanced: ranges/layers) with audition of one variant through the normal player, undo as one step, Ctrl K entry; all themes checked once.
4. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

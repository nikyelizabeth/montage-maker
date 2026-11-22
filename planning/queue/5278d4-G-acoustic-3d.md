# Task

Status: queued
Model: sonnet
Id: G-acoustic-3d
Release: 1.8.11f
Lane: A
Size: large
Owns: src/shared/ acoustic environment model (new, pure); src/main/ offline renderer for environment previews/bakes (new); src/renderer/src/ environment designer panel; test/ acoustic tests; docs/help/audio/acoustic-environments.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; native RT audio protocol; ASIO files
Tests: npm run typecheck; new test/acousticEnv*.test.ts; hw.ps1 test-native only if native is touched; npm test + build before last commit
Depends: QA-1.8.11e done; immersive panner/binaural (1.8.8) and Acoustic Space Designer (3591b) present, else `waiting`
Output: commit SHA(s) + planning/reports/G-acoustic-3d.md

## Goal
3D acoustic environments on top of 1.8.8: sources, listener, reverb zones (using Acoustic Space Designer/convolution presets), simple occlusion/obstruction as filter + level rules, authored as data and BAKED offline to audio files + a documented JSON describing zones and parameters for the engine side. Preview through the existing immersive path; no new RT architecture and no runtime for games. If preview needs a native engine change, stop that part and queue a separate gated native task with the manager. Addendum row: Later 3D acoustic environments.

## Numbered checkpoints
1. Audit (shared). Split per sub-slice (model, bake, designer) if more than 3 hours remain.
2. Model + bake. Done when: deterministic bake (hash test per seed); occlusion rules documented with measurable level/filter targets; JSON validates against schema; hostile input tests.
3. Designer. Done when: environment panel with source/listener/zones, keyboard operable, undo, Ctrl K, all themes once; video-only never starts audio service.
4. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

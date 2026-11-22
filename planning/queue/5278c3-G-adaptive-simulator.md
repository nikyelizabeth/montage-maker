# Task

Status: queued
Model: sonnet
Id: G-adaptive-simulator
Release: 1.8.11e
Lane: A
Size: medium
Owns: src/shared/ simulator logic (pure scheduling: decides what plays when); src/main/ or existing clip-launcher playback adapter calls only; src/renderer/src/ game-state simulator panel; test/ simulator tests
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; native RT audio protocol changes
Tests: npm run typecheck; new test/adaptiveSimulator*.test.ts; hw.ps1 test-native only if native is touched; npm test + build before last commit
Depends: G-adaptive-designer; clip launcher playback (1.8.7)
Output: commit SHA(s) + planning/reports/G-adaptive-simulator.md

## Goal
Game-state simulator preview: buttons/sliders set state and parameters, transitions fire on the quantised boundary via the existing clip-launcher playback path. The scheduling logic is pure and deterministic (testable offline); playback reuses the launcher; NO new RT audio path. If the launcher cannot express a transition type, record it as a deferred limit, do not touch the native engine here (queue a separate native task with the manager). Addendum row: G3 game-state simulator preview.

## Numbered checkpoints
1. Audit (shared).
2. Scheduler. Done when: a scripted state sequence produces the expected list of (time, clip, fade) events on beat/bar/marker fixtures; rapid state flapping never double-triggers; the same scripted run through offline render matches events within a frame of audio.
3. Simulator panel. Done when: transport + state controls drive playback, audio thread never waits on UI (existing launcher guarantees verified, not changed), video-only never starts audio service, all themes once.
4. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

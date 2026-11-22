# Task: 1.8.7 slice A - phaser and auto-filter with LFO/envelope (M87-phaser-autofilter)

Status: queued
Model: sonnet
Id: M87-phaser-autofilter
Release: 1.8.7
Lane: A
Size: small
Depends: M87-chorus-flanger
Owns: src/shared/music/, src/shared/audioGraph.ts, src/shared/audioProtocol.ts, native/audio-service/src/Dsp.h, native/audio-service/src/RtEngine.h, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts; phaser and auto-filter fixtures added here; npm run build:native; planning/hw.ps1 test-native; npm test and npm run build once before the last commit
Output: commit sha(s), report with test output

Preservation: MS-1. Phaser is NOT yet in src/shared/audioInserts.ts (audit 2026-11-21); auto-filter is missing.
Binding acceptance: planning/roadmap/drafts/1.8.7/508003-delay-reverb.md lines 26-38.

## Goal and acceptance
Add a phaser and an auto-filter whose cutoff/resonance modulate from an LFO or an envelope follower, routed through the existing automation system. Done when impulse/swept-tone response and attack/release fixtures pass, tempo/modulation state restores deterministically on reopen, and invalid or range-extreme parameters are rejected.

Journey: J1.

## Numbered checkpoints
1. Audit the existing filter processors in Dsp.h and the automation targets. Done when the new insert types, their parameter ranges and the automation hooks are listed.
2. Implement phaser + auto-filter (LFO and envelope modes) with fixtures: swept tone response, attack/release times, invalid-range rejection. Done when fixture tests pass.
3. Determinism-on-reopen test, native build and RT check, help section; commit `1.8.7 music: M87-phaser-autofilter ... (Claude)`. Update STATE first.

## Manager decisions
- Modulation rides the existing automation lanes; no second automation system.
- Native/RT: sonnet.
- Tests never read planning/.

# Task

Status: queued
Model: sonnet
Id: G-loop-ambience
Release: 1.8.11c
Lane: A
Size: medium
Owns: src/shared/ loop design recipe (new); src/main/ offline loop renderer (new, uses loopFind); src/renderer/src/ loop designer panel; test/ loop tests; docs/help/audio/loops-ambience.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; native sampler/RT audio code
Tests: npm run typecheck; new test/gameLoop*.test.ts; npm test + build before last commit
Depends: G-audit-contract
Output: commit SHA(s) + planning/reports/G-loop-ambience.md

## Goal
Seamless loop and ambience designer using the existing LoopFinder: pick/adjust loop region, render a click-free loop offline (equal-power crossfade at the seam, sample-accurate points), layer several ambience beds with random one-shot scatter (seeded), write loop points into manifest and WAV `smpl`. Native sustain looping stays DEFERRED (no native change). Addendum row: G1 seamless loop + ambience designer.

## Numbered checkpoints
1. Audit (shared). Record the DEFERRED row status.
2. Offline loop render. Done when: seam discontinuity (sample delta at wrap) is below a stated threshold on a tonal and a noisy fixture; looped tail repeated 8x has no level step above tolerance; loop points round-trip through export and independent parser.
3. Ambience layers. Done when: seeded scatter is deterministic; a 3-bed ambience renders to a length-bounded file; cancel leaves no partials; protected sources never touch disk unencrypted.
4. Panel. Done when: designer shows waveform + seam preview (rendered temp is encrypted for protected projects), loop audition plays the rendered loop through the normal player, Ctrl K entry, all themes once.
5. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

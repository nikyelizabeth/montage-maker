# Task: 1.8.7 slice C - smooth tempo ramps (M87-tempo-ramps)

Status: queued
Model: sonnet
Id: M87-tempo-ramps
Release: 1.8.7
Lane: A
Size: small
Depends: M87-vocoder
Owns: src/shared/music/, src/shared/audioProtocol.ts, native/audio-service/src/PolySynth.h, native/audio-service/src/SourceHost.h, native/audio-service/src/Main.cpp, test/, docs/, src/shared/music/timebase.ts, src/renderer/src/components/ tempo editor
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the timebase and ramp tests; npm run build:native; planning/hw.ps1 test-native; planning/hw.ps1 test-rt; npm test and npm run build once before the last commit
Output: commit sha(s), report with tick and sample round-trip output, screenshot paths

Preservation: MS-11. Binding acceptance: planning/roadmap/drafts/1.8.7/508040-tempo-ramps.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Reuse the existing TempoMap.ramp math and complete only the editor, engine and audio-follow gaps. Done when smooth curves schedule MIDI and stretched audio correctly through seeks, loops and tempo edits; tick and sample round trips stay within the existing plus or minus one sample tolerance; absolute video anchors do not move; and live and export agree.

Journey: J1 (MS-11); preserves every passing journey.

## Numbered checkpoints
1. Audit timebase.ts ramp math and the editor and audio-follow gaps. Record the touched symbols and the tolerance. Done when recorded; no second tempo integrator is added.
2. Implement the editor, engine and audio-follow changes with fixtures for seek, loop, tempo edit and round trip. Done when output is quoted.
3. Anchor-stability and live/export parity checks; build:native, test-native, test-rt. Commit `1.8.7 music: M87-tempo-ramps ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Reuse existing timebase code; never a second integrator.
- Tests never read planning/ files.

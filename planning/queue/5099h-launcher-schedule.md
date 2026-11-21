# Task: 1.8.7 slice B - quantized clip and scene launch (M87-launcher-schedule)

Status: queued
Model: sonnet
Id: M87-launcher-schedule
Release: 1.8.7
Lane: A
Size: small
Depends: M87-launcher-model
Owns: src/shared/music/, src/shared/audioProtocol.ts, native/audio-service/src/PolySynth.h, native/audio-service/src/SourceHost.h, native/audio-service/src/Main.cpp, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the launch schedule fixture test; npm run build:native; planning/hw.ps1 test-native; planning/hw.ps1 test-rt; npm test and npm run build once before the last commit
Output: commit sha(s), report with fixture sample positions, screenshot paths

Preservation: MS-2. Binding acceptance: planning/roadmap/drafts/1.8.7/508025-launcher-schedule.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Quantized clip and scene launch and bounded follow actions in native scheduling on the canonical timebase. Done when event sample positions match fixtures for queue, replace and cancel, loops, seek and tempo changes, and competing scene launches; runaway follow actions are capped and note-offs flush on stop.

Journey: J1 (MS-2); infrastructure preserves every passing journey.

## Numbered checkpoints
1. Audit the native scheduler and the canonical timebase (src/shared/music/timebase.ts). Record the follow-action cap and the competing-launch rule. Done when recorded in the report.
2. Implement launch scheduling with fixtures for queue, replace, cancel, loops, seek, tempo change, competing launches, cap and note-off flush. Done when the fixture output is quoted with sample positions.
3. build:native, test-native, test-rt; commit `1.8.7 music: M87-launcher-schedule ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Real-time callback never allocates, locks, or waits on IPC, disk or renderer.
- Use the existing tempo-ramp math; never a second tempo integrator.
- Tests never read planning/ files.

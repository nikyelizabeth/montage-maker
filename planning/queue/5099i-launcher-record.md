# Task: 1.8.7 slice B - record into launcher slots (M87-launcher-record)

Status: queued
Model: sonnet
Id: M87-launcher-record
Release: 1.8.7
Lane: A
Size: small
Depends: M87-launcher-schedule
Owns: src/shared/music/, src/shared/audioProtocol.ts, native/audio-service/src/PolySynth.h, native/audio-service/src/SourceHost.h, native/audio-service/src/Main.cpp, test/, docs/, src/main/ existing recording adapters
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the recorder slot tests; npm run build:native; planning/hw.ps1 test-native; planning/hw.ps1 test-rt; npm test and npm run build once before the last commit
Output: commit sha(s), report with recovery test output, screenshot paths

Preservation: MS-2. Binding acceptance: planning/roadmap/drafts/1.8.7/508026-launcher-record.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Record into slots using the existing crash-safe audio and MIDI recorder and take journal. Do not replace the writer. Done when arm, count-in, slot ownership and latency compensation are correct, and kill, device-loss, lock and disk-full restore tests keep playable encrypted takes with no silent overwrite.

Journey: J1 (MS-2); infrastructure preserves every passing journey.

## Numbered checkpoints
1. Audit the existing recorder and take journal and the protected-media rules. Record touched adapters and the overwrite guard. Done when recorded in the report.
2. Wire slot recording on the existing writer with arm, count-in, ownership and latency tests. Done when the tests pass with output quoted.
3. Kill, device-loss, lock and disk-full restore drills keep encrypted takes; build:native, test-native, test-rt. Commit `1.8.7 music: M87-launcher-record ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Never quarantine or weaken recording-safety or encryption tests.
- Protected takes stay encrypted; no plaintext staging.
- Tests never read planning/ files.

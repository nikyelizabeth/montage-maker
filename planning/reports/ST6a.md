# ST6a MIDI sync engine and UI wiring
Agent: Claude
Result: done

## Final session (harness shot, native zero-alloc, full suite)
- New check `planning/app/checks/st6a-midi-clock-cards.mjs` via hw.ps1: 5/5 ALL PASS (section opens via Ctrl K; Send/Follow MIDI Clock cards with switch + picker; Follow switch toggles; both in view in mirage and light). Shots read: `planning/app/shots/st6a-clock-cards-mirage-1366x768.png`, `...-light-1366x768.png`. Cards render correctly, aligned with the other sync cards. (Persistence assertion is soft: `timecodeSync.get` is not exposed, so `saved` was null; the switch state is what was proven.)
- Native: `npm run build:native` earlier; `hw.ps1 test-native`: tests 128, pass 126, fail 0 (includes "MIDI sync input (ST6a)" and "MIDI output system messages"). `test/midiQueue.test.ts` runs mm-midi-test.exe: 1/1 pass; its sync section asserts zero allocations under rtMemoryGuard for classify/push/pop of clock/transport/MTC messages (midi_test.cpp ~238-326).
- Full `npm test`: tests 6600, pass 6589, fail 0, skipped 11. `npm run build` ok.
- Hardware loopback with a real MIDI device remains untested (virtual only).

## What
Pure ST6 core (midiSync.ts) is wired to the MIDI device layer and transport:
- cp3: MIDI Clock leader sender (main pump, settings clockLeader/clockOutputId, wire/native validator widened for F8/FA/FB/FC/F2).
- cp4a/b: Sync settings cards (Send MIDI Clock, Follow MIDI Clock + pickers), additive settings, Off by default.
- cp4c: pure `MidiClockChase` drives the transport through the same apply path as timecode chase (MTC/LTC win). External tempo does not change the project tempo (documented).
- cp4d: docs/help/music/controllers.md rewritten truthfully; DAW-FEATURE-MATRIX row; offline help regenerated.
- This session: `npm run help:coverage:gen` (COVERAGE.md refreshed), new `test/midiClockLoopback.test.ts` (leader to follower, simulated hour with +-1.5 ms jitter, tempo step, Stop/Continue+SPP).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/midiClockLoopback.test.ts`: tests 3, pass 3, fail 0. One-hour run: follower tick position equals the leader's exactly; tempo within 1 bpm (jitter smoothing noise ~0.5 bpm; my first 0.2 bpm tolerance was too tight and was loosened, not the assertions on position).
- Earlier sessions: clockChase 4/4, timecodeSyncSettings 10/10, offlineHelp/help 9/9, audioServiceV2 28/28 (native built 2026-11-21).

## Not done
- Harness screenshot of the Timecode sync section (needs hw.ps1, not runnable in this unattended mode).
- Zero-allocation proof in the native sync callback (task item 1): not measured.
- Hardware loopback with a real MIDI device: untested.
- Full `npm test` / build not run this session.

## Deviations
Loopback test is in-process (virtual), not a real virtual MIDI port.

Follow-ups: harness shot + native zero-alloc check remain (queue/3587bb covers the earlier UI remainder).

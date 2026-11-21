# ST6a MIDI sync engine and UI wiring
Agent: Claude
Result: partial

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

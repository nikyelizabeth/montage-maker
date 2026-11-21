## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (ST6a cp3 MIDI clock leader)
Done: cp2 follower pump (earlier), MTC leader/chase (ST6c), cp3 MIDI Clock leader sender: main pump + settings (clockLeader/clockOutputId) + wire/native validator widened for F8/FA/FB/FC/F2
Native verified 2026-11-21 (Claude): build:native compiled; audioServiceV2 28/28 pass after test fix (F2 SPP now valid, old test refused it); clap/instrument native 9/9.
Done (b1): Clock leader card (switch + output picker) in TimecodeSyncSetup.tsx; typecheck ok, no UI test/harness shot yet.
Done (b2): clockFollower/clockInputId settings (additive, Off), "Follow MIDI Clock" card, main MidiSyncPump config enables clock on that input (MTC wins if both; same-device only for both); typecheck ok, timecodeSyncSettings 10/10.
Done (c): src/shared/music/clockChase.ts (pure MidiClockChase: running clock -> locate+play via project tempo map, Stop stops a driven transport, re-locate >50 ms with 300 ms settle) wired in timecodeSyncIpc.ts chaseClock (same deps.apply path; MTC/LTC win); clockChase 4/4, timecodeSyncSettings + midiSyncPump green, typecheck ok. External tempo does NOT change the project tempo (document).
Done (d): controllers.md sync section rewritten truthfully, help:offline:gen run (offlineHelp/help tests 9/9), DAW-FEATURE-MATRIX row C updated.
Done (e): help:coverage:gen, test/midiClockLoopback.test.ts 3/3 (1 h drift, tempo step, Stop/Continue+SPP), planning/reports/ST6a.md, CODEX-LOG line.
Done (f): harness check st6a-midi-clock-cards 5/5 + shots read; native test-native 126/128 pass 0 fail; midiQueue (zero-alloc sync section) 1/1; full npm test 6589 pass 0 fail 11 skipped.
Next action: none, task done.
Failing: none
Files in progress (uncommitted): none after the final commit

# Task

Status: done
Model: sonnet
Agents: claude
Id: ST6a-midi-sync-engine-and-ui-wiring
Release: 1.6.11
Lane: A
Size: medium
Depends: ST6-midi-clock-mtc (core done, commit in CODEX-LOG)
Owns: src/shared/music/midiSync.ts, native/audio-service (sync input/output), src/main (MIDI port routing), src/renderer (Sync settings), test/midiSync*.test.ts, docs/help/music, planning/reports
Must-not-touch: project format beyond additive sync settings

# Goal
Connect the pure ST6 core (src/shared/music/midiSync.ts: MidiClockLeader/Follower, MtcDecoder/Follower) to the 1.6.7 MIDI device layer and the transport.
1. Route realtime bytes (F8/FA/FB/FC/F2/F1, full-frame SysEx) from the MIDI input path with host-clock timestamps (src/shared/midiClock.ts) into the followers; no allocation/lock/IPC wait on the audio thread (done when: native/RT test shows zero allocations in the sync callback).
2. Leader mode: emit clock + start/stop/continue/SPP and MTC from the transport on a chosen MIDI output.
3. Follower mode: transport follows tempo/position; Sync settings (Off default, Leader/Follower, port, MTC rate, offset); Ctrl K entries via the command registry.
4. Update docs/help/music/controllers.md ("not yet in the app" section becomes real), real harness screenshot, DAW-FEATURE-MATRIX row, help/COVERAGE.
5. Tests: loopback/virtual-port end-to-end, drift over a simulated hour, existing midiSync.test.ts stays green.

# Manager decisions
- Core is a TempoSyncBackend (follower) so the Link/other backends share one interface.
- Sync stays off by default; 29.97 is drop-frame only (23.976 deferred to ST6b with LTC).

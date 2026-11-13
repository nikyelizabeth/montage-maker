## STATE (updated 2026-11-13 by Claude)
Last commit: see CODEX-LOG.md ST6a line (cp2 main sync pump)
Done: cp1 = native clock/MTC input queue + midiSyncSet/Pull; cp2 = src/main/midiSyncPump.ts (MidiSyncPump: set/pull/stop, ns->seconds, feeds MidiClockFollower/MtcFollower) + src/shared/midiSyncPull.ts parser + test/midiSyncPump.test.ts (4 pass; midiSync 10 pass; typecheck ok). Pump is NOT yet registered in main/index (needs cp4 settings: config() source + timer + transport hookup)
Next action: cp3 = leader output (MidiClockLeader/MTC encode -> MIDI output route from the transport); then cp4 Sync settings (store mode/port/MTC rate/offset, register pump timer in main, apply follower tempo/position to transport, UI + Ctrl K + help/matrix/COVERAGE), cp5 drift-over-an-hour test
Failing: none
Files in progress (uncommitted): none (unrelated dirty planning/ shots and scratch files were already dirty on entry and are not committed)

# Task

Status: ready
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

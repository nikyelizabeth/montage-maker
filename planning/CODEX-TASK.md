## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (ST6a2 cp4)
Done: cp4 (build:native ok; test:native 129 tests, 127 pass, 0 fail, 2 skipped; new test "MIDI output system messages (ST6a clock leader)" passes)
Next action: cp5 Sync settings UI (Clock leader toggle + output picker next to Send MTC, Ctrl K entry, clockSend error text).
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Agents: claude
Id: ST6a2-midi-clock-ui-follow-native-verify
Release: 1.6.11
Lane: A
Size: medium
Depends: ST6a-midi-sync-engine-and-ui-wiring (cp3 clock leader sender, commit 46b81fbcd)
Owns: src/main/midiSyncPump.ts, src/main/timecodeSyncIpc.ts, native/audio-service (system-message validator only), src/renderer (Sync settings rows, timecodeFollow), src/shared/timecodeSyncSettings.ts, test/midiSync*.test.ts, test/midiClock*.test.ts, docs/help/music, docs/DAW-FEATURE-MATRIX.md, docs/help/COVERAGE*, planning/reports
Must-not-touch: project format beyond additive sync settings

# Goal
Finish ST6a after cp3 (MIDI Clock leader sender, main + settings + widened wire/native validator).
1. cp4 native verify: `npm run build:native` and `npm run test:native` via planning/hw.ps1; add a native test that midiOutputSystem accepts F8/FA/FB/FC/F2 and still refuses other 1/3-byte shapes. Done when: both pass, output quoted.
2. cp5 Sync settings UI: Clock leader toggle + output picker next to Send MTC (same shared components, Ctrl K entries through the command registry); shows `clockSend` status error text. Done when: harness check shows the row, saving round-trips, Off default.
3. cp6 follower: source `clock` (input picker) feeds MidiClockFollower tempo/position into the transport (tempo follow applies to the project tempo as a transient follow, never rewrites the saved tempo map; SPP/Start/Stop locate/play/stop through the existing timecodeFollow path). Done when: loopback test (leader pump -> follower) drives a fake transport and a simulated one-hour drift test stays within 1 tick.
4. cp7 docs: replace "MIDI Clock and MTC chase (not yet in the app)" in docs/help/music/controllers.md with the real behaviour; DAW-FEATURE-MATRIX row; help/COVERAGE; real harness screenshot.

# Manager decisions
- Leader pulses come from the tempo map (not a free-running bpm), so tempo changes stay phase continuous; clock leader needs no new protocol version (validator widening only; service and app ship together).
- Sync stays Off by default; 29.97 is drop-frame only.

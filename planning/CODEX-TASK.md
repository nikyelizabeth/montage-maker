## STATE (updated 2026-11-13 by claude-opus)
Last commit: ST6c cp3a MTC leader generator (see git log); cp2 15f939c0, cp1 12662f9d
Done: cp1, cp2 (unit; the loopback harness check runs with the cp4 UI harness), cp3a (pure generator + decode test). cp3b (native send of system messages through the MIDI output worker: worker only carries 3-byte channel Events today) -> follow-up; UI hides MTC leader until then.
cp4a (Sync section code: components/music/TimecodeSyncSetup.tsx in Settings > Audio & MIDI, shared TimecodeField, store/timecodeSync, Ctrl K timecodeSync.openSettings/toggleLeader) committed.
cp4b harness done: planning/app/checks/st6c-timecode-sync.mjs 21/21 (1366) + 11/11 shots (1440); real loopback locks at 01:00:01:xx. Fixed: AudioReply envelope unwrap in timecodeSyncIpc (pumps never got LTC state), App command ids in menuItems.APP_COMMAND_IDS.
Next action: cp5 help page + tutorial step + DAW matrix row + ui:inventory; then full npm test + build, report, follow-up queue file (cp3b native MTC send, cp6 drift QUIET run).
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: ST6c-timecode-sync-app-wiring-and-ui
Release: 1.6.11
Lane: A
Size: large
Depends: ST6b-ltc-timecode-chase-and-machine-link (cp1-cp4 on develop: 9b55141a, f714aced, 64918011, 6520404d)
Owns: src/main (timecodeSyncPump registration, sync IPC, settings), src/preload (sync bridge), src/renderer (Sync settings section, transport follow hook, video player follow), src/shared (sync settings schema, commands), native/audio-service (MTC leader output only), test, docs/help, docs/spec/timecode-sync.md, planning/reports
Must-not-touch: project format beyond additive sync settings; native Ltc.h / LtcPort.h behaviour (bug fixes only, with mm-ltc-test); audio thread rules (no IPC/disk/locks)

# Goal
Make ST6b's timecode sync usable in the app (owner 2026-11-09 14:46 "add it"). Engine, service protocol (ltcSet/ltcPull, protocol 22), chase engine (src/shared/music/timecodeChase.ts) and main pump (src/main/timecodeSyncPump.ts) exist and are tested. Read docs/spec/timecode-sync.md first; it is the behaviour contract.

## Manager decisions (made by claude-opus in ST6b; keep them)
- Native audio engine has NO varispeed: music transport resolves by jump only. "Resolve: varispeed" applies only to the video player (playbackRate). The UI must say so (no fake control for audio).
- Leader LTC overwrites its chosen output channel (never mixed); UI warns when the channel is 1/2 (main mix).
- MTC chase input comes from MidiSyncPump.onMtc (one consumer of the MIDI sync queue); never a second midiSyncPull consumer.
- Loopback self-test (ltcSet loopback) is a diagnostics action, not a sync mode.
- Sync is Off by default; video-only projects never start the audio service for sync (Off stays Off).
- ST6a's remaining Sync UI (queue-hold/ST6a-midi-sync-engine-and-ui-wiring-waiting.md) shares this settings section: build ONE Sync section (MIDI clock/MTC + LTC), do not build two.

## Checkpoints (one commit each; typecheck + named tests before each)
1. Settings + registration: additive sync settings schema in src/shared (source off/ltc/mtc, input channel, leader on/channel/userBits/level, ChaseSettings) with validation + defaults; main creates TimecodeSyncPump (and MidiSyncPump with onMtc) only when source != off or leader on, ticks every 25 ms, stops on Off / sign-out / lock / shutdown. Done when: unit test for schema validation + a main registration test with a fake service (pump starts/stops with settings; Off sends ltcSet reader:false leader:false).
2. Transport follow: main forwards TimecodeSyncStep to the window owning the transport (new event channel registered in windows.ts); the renderer applies locate/play/stop through its existing audio:transport path (instruments path included) and the video player follows (locate + playbackRate when resolve=varispeed). Done when: renderer hook unit test (steps -> transport calls, throttle respected) + one harness check: loopback self-test leader -> reader with source LTC moves the music transport to the start-offset timecode.
3. MTC leader out: quarter frames (encodeQuarterFrames) + full frame on locate via the existing MIDI output worker, from the transport playhead + start offset. Done when: test that a 2 s play produces consecutive quarter-frame sets decodable by MtcDecoder at each rate, and a locate sends one full frame.
4. Sync settings UI in Settings > Audio (or the existing Sync section of ST6a): source, input/output channel pickers from the device's channel list, rate, start offset (timecode field), per-source offset ms, freewheel frames, jump threshold, resolve (varispeed labelled "video player only"), leader on/channel/level/user bits, status line (state, incoming TC, drift ppm, errors), "Test loopback" button; commands registered in src/shared/commands.ts (Ctrl K: "Timecode sync settings", "Toggle timecode leader"). Follow docs/spec/ux-guidelines.md, shared components/tokens; SettingsV2.png is the board for the settings layout. Done when: harness shots in every theme (mirage, studio, hardware, light, gray, pink, hc) at 1366x768 + 1440x900, Read board + shots, difference table in the report.
5. Help: docs/help page "Timecode sync and machine link" (two-computer setup, calibration, cabling, clock reference, what is tested), linked from the settings "?" popover; tutorial step for the new journey stage; DAW-FEATURE-MATRIX row; UI-FEATURE-INVENTORY entries (npm run ui:inventory).
6. Drift measurement (QUIET mode, owner hardware): two independently clocked devices (onboard output -> Scarlett Solo 3rd gen input, record driver versions), 1 h with source LTC, log TimecodeSyncPump.status().driftPpm every 10 s into the report. If the owner hardware is unavailable: Result partial for this checkpoint only, never fake a number.
7. Full npm test + npm run test:native + npm run build before the last commit; then queue 3587cb1-UIREVIEW-ST6c (already queued) runs.

## Platform fit
- Reuses: shared Settings section layout, form controls (select, number, toggle, timecode input if present; else add a TimecodeField to the shared library first), status chip, "?" help popover.
- Registers: commands timecodeSync.openSettings, timecodeSync.toggleLeader in src/shared/commands.ts; settings section via the settings registry.
- Specialised: none; sync is app-wide (music + video).
- Tests: unit (schema, pump registration, renderer follow hook, MTC leader), harness (loopback follow), visual (all themes, 2 sizes); compatibility: settings additive with defaults, projects untouched.
- New shared pattern?: no (TimecodeField would be a new shared control: add to the library, not one-off).
- Workflow: Settings > Audio > Sync: pick source/leader, test loopback, play; transport follows.
- Priority tier: Rare (settings + Ctrl K); status visible only while sync is on.
- Map: UI inventory rows for the Sync section and the two commands.
- Deviations from the board: none planned.

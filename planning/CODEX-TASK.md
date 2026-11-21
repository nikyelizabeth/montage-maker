## STATE (updated 2026-11-21T00:00Z by claude-opus)
Last commit: c8ad4907d PREP-1.6.23: version 1.6.23, What's new Capture engine core section, report (Claude)
Done: cp1-cp5, cp7 (2026-11-13: 12662f9d6, 15f939c09, d243093c3, f0dca6a47, cfd198b5c, cf40b6466); MTC send via ST6c2 (5054b9db9, 3fecbb280, 0d51e9e8a); UI review fix 432c32167, re-review 41ce6d84a PASS. Stale re-promotion: closed with no code change; 29/29 ST6c tests re-run green on HEAD.
Next action: none; cp6 two-clock drift run stays in queue-hold/3587cca (owner hardware + QUIET), polish in queue-hold/3587cb1c and 3587cc1p.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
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

## Manager decision (2026-11-21 14:45 UTC)
Real hardware (Scarlett Solo, Komplete Kontrol, QUIET RT soaks, test:rt on a device) only when planning/OWNER-PRESENT exists and is dated today. Without it: never create planning/QUIET, null-device/automated checks only, record "device part untested (owner not present)" and queue the device part to planning/queue-hold/<id>-device-owner.md.

## STATE (updated 2026-11-19 by claude-opus)
Last commit: f2c0c73ee UIREVIEW-ST6c-fix: stale re-promotion closed, already done 2026-11-13 (41ce6d84a, PASS; polish 3587cb1c in queue-hold); STATE and Status done (claude-opus)
Done: stale re-promotion closed. ST6c2 was finished 2026-11-13: cp1 5054b9db9 (native midiOutputSystem, test:native 118/0/2), cp2 3fecbb280 (MtcLeaderPump, mtcLeaderPump 5/5), cp3 0d51e9e8a (Send MTC UI, st6c check 40/40 + 7-theme shots), close 8367389df (full npm test 4492 pass/0 fail/3 skip, test:native 118/0/2, build ok; Result partial). cp4 one-hour drift run is held in planning/queue-hold/3587cca-ST6c2b-timecode-drift-run.md (owner Scarlett + QUIET). UI review d84971f63 PASS; polish landed via lane B 9d0f36b5e. Report: planning/reports/ST6c2-mtc-leader-native-send-and-drift-run.md.
Next action: none; runner picks the next queue file. Manager: delete stale planning/queue/3587cb-ST6c-timecode-sync-app-wiring-and-ui.md (done), 3587cb1a-FIX-ST6c-review.md (done 432c32167), 3587cc1-UIREVIEW-ST6c2.md (done d84971f63); they keep being re-promoted.
Failing: none (no code changed; no tests run for this closure)
Files in progress (uncommitted): none of mine. Pre-existing dirty paths (CODEX-LOG.md, CODEX-TASK.md history, planning/app/checks/*, planning/app/shots/*, deleted ALERT-A-stray-renderer-music-folder.md, etc.) left uncommitted.

# Task

Status: done
Output: already done (5054b9db9, 3fecbb280, 0d51e9e8a, 8367389df; review d84971f63 PASS; cp4 drift run in queue-hold/3587cca)
Model: opus
Agents: claude-opus
Id: ST6c2-mtc-leader-native-send-and-drift-run
Release: 1.6.11
Lane: A
Size: medium
Depends: ST6c-timecode-sync-app-wiring-and-ui (cp1-cp5 on develop: 12662f9d, 15f939c0, d243093c, f0dca6a4, cfd198b5 + cp5 commit), 3587cb1-UIREVIEW-ST6c
Owns: native/audio-service (MIDI output worker system messages for MTC only), src/shared/audioProtocol.ts (one additive request), src/shared/music/mtcLeader.ts, src/main/timecodeSyncIpc.ts, src/main/timecodeSyncPump.ts, src/renderer/src/components/music/TimecodeSyncSetup.tsx, src/renderer/src/store/timecodeSync.ts, test, docs/help/music/timecode-sync.md, docs/spec/timecode-sync.md, planning/reports
Must-not-touch: Ltc.h / LtcPort.h behaviour; audio thread rules (no IPC/disk/locks/alloc in the callback); project format; existing 3-byte channel Event path semantics

# Goal
Finish the two ST6c checkpoints that could not be done in ST6c: (cp3b) real MTC leader output through the MIDI output worker, and (cp6) the one-hour two-clock drift measurement on owner hardware.

## Manager decisions (made by claude-opus in ST6c; keep them)
- MTC generator is pure and tested (src/shared/music/mtcLeader.ts, test/mtcLeader.test.ts 7/7: consecutive sets at all 6 rates, one full frame per locate). 23.976 is sent as the 24 code, 29.97 NDF as the 30 code, frame timing stays real.
- The MIDI output worker (native/audio-service/src/MidiPortOutput.h) only carries 3-byte channel Events today. MTC needs 2-byte system common (0xF1 dd) and a 10-byte SysEx full frame. Add a separate fixed-size system-message queue on PortOutput (worker-owned send, never the audio callback), fed by a control-thread request; do not widen the RT Event struct.
- Timing: quarter frames are scheduled from the transport playhead + start offset on the service host clock with a short lookahead (<= 40 ms), so jitter is the worker's 1 ms sleep, not IPC. Generation/cancel semantics like channel events (a locate/stop cancels pending quarter frames and sends one full frame).
- The settings schema already has mtcLeader + mtcOutputId (Off by default); the UI does NOT show them until this task makes them real.
- Sync stays Off by default; video-only projects never start the audio service; Off/lock/quit stop MTC output.
- Drift run (cp6) only in QUIET mode with owner hardware; never fake a number.

## Checkpoints (one commit each; typecheck + named tests before each)
1. Native: PortOutput system-message queue + request (e.g. `midiOutputSystem {deviceId, packets:[{bytes, dueNs}]}`, protocol bump, TS + native validators agree, bytes limited to 0xF1 dd and F0 7F .. 01 01 .. F7). Done when: native test with the virtual test output (`mm-test-midi-output`) observes quarter frames in order with dueNs respected and a full frame after a cancel; `npm run test:native` green.
2. Main: MTC leader pump in timecodeSyncIpc (MtcLeader + transport snapshot -> worker request every tick, lookahead), stops on Off/lock/quit. Done when: unit test with a fake service shows a 2 s play produces sets MtcDecoder reads at 25 and 29.97 DF, and a locate sends exactly one full frame.
3. UI: "Send MTC" checkbox + MIDI output picker in the Timecode sync section (shared controls), Ctrl K text unchanged; help page "MTC send" moves from "not yet" to "tested". Done when: st6c-timecode-sync check extended (virtual output receives quarter frames while playing) passes, shots in all 7 themes at 1366x768 + 1440x900, board/app difference table.
4. Drift (QUIET, owner hardware): onboard output -> Scarlett Solo 3rd gen input (record driver versions), source LTC 1 h, log TimecodeSyncPump.status().driftPpm every 10 s into planning/reports. If the hardware or QUIET is unavailable: Result partial for this checkpoint only.
5. Full npm test + npm run test:native + npm run build before the last commit.

## Platform fit
- Reuses: MIDI output worker, shared Select/Checkbox, Timecode sync section, settings schema (already additive).
- Registers: nothing new (existing commands).
- Specialised: none.
- Tests: native worker test, main pump unit test, harness extension, visual all themes.
- New shared pattern?: no.

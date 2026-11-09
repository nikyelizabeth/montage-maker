## STATE (updated 2026-11-09T00:00 by claude-opus)
Last commit: (this commit) 1.6.9 DAW-D18b cp4 device/OS matrix + docs (cp1 = 8314234c, cp2 = b8841967, cp3 = 27bf3b82)
Done: cp1 (engine already applied graph gain/pan to instruments; model now accepts gainDb/pan/locked on MIDI tracks; live fader/pan-only changes go as setTrack so a playing instrument is not retired; native test -6.000 dB + pan-law split); cp2 (MIDI/instrument/drum tracks use TrackStrip: fader, dB, pan, M/S, lock, style; no arm/trim/routing; journey 44/44 + protected 48/48; help basics.md item 11 + mixer-instrument-strip.png; UIREVIEW queued 3460b1); cp3 (setNullInput on the paced null clock via fillNullInputs + atomic restart flag; audio:debugNull(ch, { realtime: true }); busy soak 8/8: 0 lost/dropped/xruns, 30.32 s in 30.12 s wall, page switch p95 12 ms; native 71/71, recording 17/17); cp4 (J1 Tested-on table + D18b timings/soak numbers, feature matrix, HANDOFF, report; full npm test 3077/3076 0 fail 1 skipped, build OK)
Next action: none (task done; next queued task 3460b1 UIREVIEW-DAW-D18b).
Failing: none (test/audioEncode.test.ts stem-batch cancel flaked once under parallel load, passes alone and in both full runs; not touched)
Files in progress (uncommitted): none

# Task

Status: done
Output: 8314234c, b8841967, 27bf3b82, final cp4 commit (see git log "DAW-D18b cp4")
Model: opus
Agents: claude-opus
Id: DAW-D18b
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: medium
Depends: DAW-D18 (commits 6f70661d, 68461207 and its final commit)
Owns: src/main/audioIpc.ts (debugNull test hook only), src/preload/index.ts (debugNull signature only), native/audio-service (null device test input only), src/shared/music/instrumentScore.ts, src/main/instrumentLive.ts, src/renderer/src/components/music/Mixer.tsx, test/*, test/native/*, planning/app/checks/daw-d18-*.mjs, docs/DAW-FEATURE-MATRIX.md, docs/journeys/J1-musician.md, docs/help/** (mixer page)
Must-not-touch: master, tags, ..\montage-maker, stable data, planning/run-agents.ps1 and other runner files, export defaults, encryption policy
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/audioRenderInstruments.test.ts test/audioEncode.test.ts (+ new tests); npm run test:native via planning/hw.ps1 test-native for native changes; full npm test + npm run build before the last commit

## Goal
Finish the DAW-D18 remainder found by the in-app song journey (planning/reports/DAW-D18.md): (1) the busy-UI capture soak, which needs a real-time null input; (2) MIDI/instrument tracks have no fader or pan in the mixer and the built-in instrument plays at a fixed level, so a song cannot be balanced; (3) a device/OS matrix and journey performance numbers recorded honestly.

## Checkpoints
1. Instrument level and pan in the engine. Instrument tracks' `gainDb`/`pan` (and mute/solo as today) apply to the built-in instrument in live playback, offline render and stems, using the existing pan law. Done when: a native/offline test renders one note at 0 dB and at -6 dB / L40 and the peaks differ by 6 dB (Â±0.1) with the pan law's channel split; the D17d stems null test (sum of stems = mix within 1 LSB) still passes; video-only never starts audio.
2. Mixer strip for MIDI/instrument tracks. Replace the "pending" strip (Mixer.tsx `mixer-pending-track`, text "piano roll below" is also wrong on the Mix page) with the shared TrackStrip fader, dB entry, pan entry, M/S and lock for `midi`/instrument tracks (no record arm, no trim). Done when: daw-d18-journey sets the MIDI strip to -6 dB/R20, its stem peak drops 6 dB, the value survives save/relaunch (canonical hash), and a UIREVIEW task is queued (rule: every UI change gets `<prefix>1-UIREVIEW-...`). Help page for the mixer updated with a real harness shot.
3. Real-time null input (test hooks only). Native `setNullInput` also works on the non-manual null clock; `audio:debugNull(channels, { realtime: true })` opens it (`debugNullRate` stays 48000 for the recorder). Done when: `planning/app/checks/daw-d18-busy-capture.mjs` (already written, header says not runnable yet) passes: 30 s two-input take while pages switch every second and the main thread is blocked 150 ms twice a second â€” 0 lost, 0 dropped, both inputs equal, within 10 % of wall time, clips placed with that length, page-switch p95 < 500 ms; native suite passes; remove the "NOT RUNNABLE YET" header.
4. Device/OS matrix + numbers. Add a "Tested on" table to docs/journeys/J1-musician.md: this PC's Windows build, CPU, audio path (null/test clock, default output), MIDI (on-screen keyboard), screen size; every other row (physical interfaces, controllers, other Windows builds, high-DPI hardware, macOS/Linux) marked untested. Record the D18 journey timings and the soak's page-switch latency/xruns. Done when: the table exists, the feature matrix 1.6.9 section is updated, nothing untested is claimed.

## Manager decisions (already made in DAW-D18)
- MIDI input ports are not reopened automatically on relaunch (existing design in MidiInputsSetup); the journey checks that the saved choice is remembered. Do not change this.
- An instrument score with no tracks renders audio only (src/main/audioRender.ts, DAW-D18); keep that.
- Plugins: no plugin hosting in this release; "plugins restored" is recorded as not applicable, not faked.
- Commit rule: one validated commit per checkpoint, subject `1.6.9 DAW-D18b cpN ... (Claude)`, STATE updated before each commit, report planning/reports/DAW-D18b.md.

## Platform fit
Reuses: TrackStrip, Fader, ValueEntry, shared pan law, AudioRenderJobs, stems plan. Registers: no new commands. Specialised: instrument strips have no arm/trim. New shared pattern: none.

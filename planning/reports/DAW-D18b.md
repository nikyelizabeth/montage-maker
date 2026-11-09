# DAW-D18b report: instrument fader/pan, MIDI mixer strip, busy-UI capture soak, device/OS matrix

Agent: claude-opus
Result: done
Release: 1.6.9 DAW MIDI and instruments

## Journey status (J1 Musician)
- Stage 1 New song: PASS (unchanged).
- Stage 2 Record: PASS with test inputs. Now also under a busy UI: 30 s two-input take on the real-time test clock, 0 lost, 0 dropped, 0 xruns.
- Stage 3 Mix (basic): PASS for audio **and MIDI/instrument** tracks. The D18 gap (no instrument fader/pan) is closed. LUFS/true-peak targets come in a later release.
- Stage 8 Export/reopen (basic): PASS (stems + WAV/FLAC/MP3, 2 relaunches, identical hash, protected outputs only `.mmenc`).
- No stage regressed: `daw-d18-journey.mjs` 44/44 (was 40/40), `--protected` 48/48 (was 45/45).

## Commits
- 8314234c cp1: instrument fader/pan in the engine path and model, live fader moves keep the instrument playing, native proof.
- b8841967 cp2: MIDI mixer strip, journey step, help page and shot, UIREVIEW queued.
- 27bf3b82 cp3: real-time null input (test hooks) and busy-UI capture soak.
- (final commit) cp4: J1 "Tested on" table and timings, feature matrix, HANDOFF, this report, two old tests updated, MAP.

## What and why
1. **Engine (cp1).** The DAW-D18 report said "engine ignores instrument gainDb/pan". That was wrong. `sectionToGraph` already gives every MIDI track a graph track with its gain and pan, and the instrument source attaches to that track (offline `OfflineSourceFeed`, live `instrumentPrepare` on `lastSpec`). The real gaps:
   - The model refused `setTrack` gainDb/pan on instrument tracks (mute/solo only).
   - Every editor sync (`audio:playback:sync`) set a new graph, which retires the live instrument host. A fader move during playback would silence the instrument until the next Play.
   Fixes: `INSTRUMENT_STRIP_FIELDS` (mute, solo, gainDb, pan, locked, color, icon; range-checked) in `src/shared/music/model.ts`. Also `faderOnlyChanges(prev, next)` in `src/main/instrumentLive.ts`: while instruments play, with the same refs and metronome, a change that is only gainDb/pan on non-folder tracks goes out as `setTrack` levels (native keeps `lastSpec` in step). Everything else, and any render/derive sync in between, still does the full sync.
2. **Strip (cp2).** In `Mixer.tsx`, `FADER_STRIP_TYPES` sends midi/instrument/drum tracks to the shared `TrackStrip`. The strip already omits arm and trim for non-audio tracks; RoutingControls are hidden for instrument tracks. The stale pending box ("piano roll below") is gone. Folders keep their small box without the wrong text. The lock tooltip names only the controls an instrument strip has.
3. **Real-time null input (cp3, test hooks only).** `Main.cpp` has one `fillNullInputs` helper, used by the manual `advance` and by the paced `runNull` thread. `setNullInput` works on any null clock except a device-loss fallback. The pattern restart goes through an atomic flag consumed on the clock thread, so there is no shared write of `nullInPos`. `audio:debugNull(ch, { realtime: true })` opens the paced clock (options validated; `debugNullRate` stays 48000).
4. **Matrix (cp4).** `docs/journeys/J1-musician.md`: D18b run paragraph (timings, MIDI stem numbers, soak numbers) and a "Tested on" table. Only this PC, its test clocks/default output and the on-screen keyboard are marked tested; every other row is untested. `docs/DAW-FEATURE-MATRIX.md` 1.6.9 section updated.

## Tests (real output)
- Native C++ synth test (`test/polySynthNative.test.ts`, prints the line): `instrument fader/pan: unity peak L 0.0055 R 0.0055, -6 dB/L40 peak L 0.0035 R 0.0018, pan-compensated drop -6.000 dB`. Every sample equals gain x pan-law ratio. Pass.
- `test/instrumentStrip.test.ts` (new) 3/3: model accepts fader/pan/lock and refuses trim and out-of-range values; graph carries gain/pan; stem keeps it; round trip; `faderOnlyChanges` cases.
- Updated old tests that pinned the refusal: `test/musicModel.test.ts` (now trim), `test/musicInstrumentPreset.test.ts` (fader allowed; trim and polarity refused).
- `test/native/audioRecordingNative.test.ts` 17/17 incl. new paced-clock test: `paced null capture: 72960 frames (1.520 s) in 1.532 s wall`; the shared-input tracks are identical.
- Native suite (`hw.ps1 test-native`) 71/71 after cp1 and again after the Main.cpp change (stems null test 1 LSB).
- `daw-d18-journey.mjs` 44/44. New checks: MIDI strip present (fader, dB, pan, M/S, lock, no arm/trim); stored -6 dB/0.2; MIDI stem L+R power peak `drop: -5.94` (before [-46,-46], after [-53.5,-50.8]); R louder than L; saved song holds the MIDI strip values; 2 relaunches, same hash `f45e87446f64ac0b`.
- `daw-d18-journey.mjs --protected` 48/48 (second stems batch also only `.mmenc`; plaintext scan 0 hits over 132 files).
- `daw-d18-busy-capture.mjs` 8/8: `{"lost":[0,0],"dropped":0,"xruns":0}`, frames `[1455360,1455360]`, `{"seconds":30.32,"elapsed":30.12}`, clips `[1475584,1475584]`, page switch `{"n":28,"median":8,"p95":12,"max":12}`, 56 blocks.
- Full `npm test`: `# tests 3077 # pass 3076 # fail 0 # skipped 1` (the CLIP vocabulary test, as before). `npm run typecheck` clean. `npm run build` OK.
- Flaky (record): `test/audioEncode.test.ts` "stem batch ... cancel leaves none" failed once in a parallel run of 4 files ('a.wav' still present after a 2 s wait for a fire-and-forget delete; 2686 ms vs 254 ms). It passed alone and in both full runs. The code was not touched by this task. Candidate for docs/FLAKY.md at the next QA.

## In-app checks and screenshots
- planning/app/shots/daw-d18b-midi-strip.png (1366x768, mirage), daw-d18b-midi-strip-protected.png, daw-d18-busy-capture.png/.json; help image docs/help/music/images/mixer-instrument-strip.png.

## UI self-check (MixerV1.png "Prophet" instrument strip vs app shot)
| Element | Board | App | Status |
|---|---|---|---|
| Strip layout (name, insert chips, sends, pan knob, fader + meters, dB, M/S, output) | same as audio strips | same as audio strips | matches |
| Record arm R on the instrument strip | shown | absent | intentional (task: no record arm; MIDI recording is on the transport) |
| Insert chips | "Chorus" | "–" placeholders | MISSING: instrument tracks have no inserts yet (model refuses) |
| Sends bars | one bar | empty "SENDS" area | MISSING: sends on instrument tracks not supported yet; area kept so faders line up |
| Lock button | not on board | present | kept (shared strip, owner-approved MX-1b2 control) |
| Overall board styling (taller faders, top bar layout) | MixerV1 | current mixer | out of scope (separate mixer fidelity task 3554n, 1.6.10) |
UIREVIEW queued: planning/queue/3460b1-UIREVIEW-DAW-D18b.md.

## Deviations
- Owns did not list `src/shared/music/model.ts` or `src/main/audioPlaybackIpc.ts`. Both were needed to meet the acceptance criteria (the model refused the fader; a sync retired the live instrument). The changes are kept minimal and covered by tests. "Codex decision": safest in-scope option, recorded here.
- cp1's "D17d stems null test still passes": verified via native suite (`stems null test: max |sum(stems) - mix| = 1 LSB`). Video-only never starting audio: untouched paths; the full suite covers it.
- A `cmake --clean-first` on one target wiped the other native test binaries for one full run (7 skipped). Native was rebuilt and the full suite re-run: 1 skipped.

## Follow-ups
- 3460b1 UIREVIEW-DAW-D18b (queued).
- Instrument-track sends/output/inserts (not in this task; feature matrix lists them as not available).
- Physical interfaces/controllers, other Windows builds, high-DPI hardware: untested (Tested on table).

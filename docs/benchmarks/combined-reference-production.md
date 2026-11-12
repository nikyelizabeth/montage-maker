# Music Video reference production (Combined end-to-end journey)

Harness: `planning/app/checks/combined-e2e-journey.mjs` (registered in `npm run journeys`; re-run every release).
Run alone: `node --import ./test/ts-hooks.mjs --test --test-timeout=580000 planning/app/checks/combined-e2e-journey.mjs` after `npm run build`.
Raw result: `planning/app/shots/combined-e2e-journey.json`. Isolated profile under `%TEMP%` (fresh.mjs); no stable data touched.

Verdicts: PASS / PARTIAL (works, but part of the step is a capability that does not exist yet) / NOT AVAILABLE YET / FAIL.
A missing capability is a finding, not a harness failure.

## Results

### 2026-11-09, develop (app 1.6.8 → 1.6.9 cycle), this PC (Windows 11, WASAPI shared 48 kHz/480), claude-opus

35/35 checks passed.

| Step | Verdict | Evidence |
|---|---|---|
| 1. Music project, several audio + MIDI tracks | PASS | New Music Project; 2 MIDI clips (instrument track) + 2 recorded takes (test null clock, 96000 frames each) on Audio 1/2; audio clips `anchor: absolute`, MIDI clips tick-placed |
| 2. Video clips, effects, beat-synchronised cuts | PARTIAL | Same project in Music Video studio; 2 clips added as one op batch (`clip.add`), Warm filter + 0.5 s Dissolve (`clip.set`). Beat-synchronised cuts/transitions: NOT AVAILABLE YET (no beat grid/snap on the video timeline) |
| 3. Tempo change, anchors | PARTIAL | 120 → 90 bpm (song Inspector): MIDI clip ends 8.000 s → 10.667 s (ticks kept), recorded audio starts unchanged, video clips unchanged. Beat-anchored VIDEO events: NOT AVAILABLE YET (video has no anchor field) |
| 4. Save, close, reopen | PASS | Ctrl+S; editor = disk = reopened canonical hashes for the music section AND the video section (arrangement + media); graceful quit; tempo 90 and the effect kept |
| 5. Undo/redo across music + video | PASS | One shared history: Undo 1 = tempo only; Undo 2 = the effect batch as one step; Redo in order; final state identical to the state before undo |
| 6. Export, A/V sync | PARTIAL | 1920x1080 H.264 + AAC, 6.0 s. Flash/click clip: flashes at 1.000/2.000 s, clicks at 1.00002/2.00002 s → offset 0.0 ms (limit 33.3 ms). The SONG is NOT mixed into the video export (NOT AVAILABLE YET; it exports separately via Mix as). Video sound is off by default and had to be included in the mixer |
| 7. Recoverable failures | PASS | Render cancelled while running → `cancelled`, no output file, project unchanged. This app's audio service killed (taskkill by PID, other lanes untouched) → supervisor respawned it (spawn log 2 → 3), Preview still settles, project hashes unchanged |

Performance on this PC (seconds from first launch unless noted): startup 8.2, step 1 done 16.9, reopen (graceful quit → project back) 9.3 s, 6 s export 3.5 s, renderer JS heap 22 MB. Audio deadline misses: not measured by this journey (see `test:rt` / daw-d18-busy-capture).

Not covered yet (follow-up 3462ib): missing media file on reopen, frame-rate change, audio device disconnect, deadline-miss counting, hard kill of the FFmpeg child.

### 2026-11-10, develop (1.6.9 cycle), this PC (Windows 11, WASAPI shared 48 kHz/480), claude-opus: adverse conditions

58/58 checks passed (steps 1–7 unchanged from the run above; A/V parsing now in `planning/app/checks/lib/avsync.mjs`, unit-tested by `test/combinedJourney.test.ts`, 6/6).

| Step | Verdict | Evidence |
|---|---|---|
| 8. Missing file on reopen | PASS | Sync clip's Library object (`library/objects/..`) renamed away after save, app reopened: project opens, media entry flagged `missing: true`, 2/2 clips and 2/2 media kept, toast "1 file is missing. Use "Relink missing…" to find them.", music hash unchanged, Library asset entry kept. File restored + reopen: missing cleared, video and music hashes equal the pre-rename hashes |
| 9. Frame-rate change | PASS | 30 → 25 fps through the Export setup "Frame rate" select (there is no fps/render op in the ops registry: finding). Export 25 fps, 6.0 s; flashes 1.000/2.000 s, clicks 1.00002/2.00002 s → offset 0.0 ms (limit 40 ms); music hash unchanged |
| 10. Device disconnect | PARTIAL | `debugUnplug(false)` then `(true)` during playback on the paced null clock: no crash, transport kept playing (position 71680 → 454656), device state `closed` before/during/after, project hashes unchanged. The null clock has no device, so the disconnect path itself is NOT exercised: needs the real interface (Scarlett, QUIET mode) |
| 11. Deadline misses + memory | PARTIAL | 10.03 s playback (paced null clock) from the Music Video studio: engine counters from the transport play/stop replies: callbackOverruns 0, lateCommands 0, missingFrames 0, xruns 0 over 2071 blocks. Memory before/after: renderer heap 20/20 MB, main 133/134 MB, audio service 28/28 MB. Finding: engine `tracks: 0` while playing from the Music Video studio (the song is not loaded into the engine there; transport runs silent). Real-device misses need the Scarlett in QUIET mode |

Performance: 25 fps export 3.0 s; whole journey 147 s.

### 2026-11-10, develop (1.6.9 cycle), this PC in QUIET mode (lane B idle), Focusrite interface, claude-opus: real device

Device: Focusrite USB reporting `USB\VID_1235&PID_8211` "Scarlett Solo USB" (owner-confirmed Scarlett Solo 3rd gen, see docs/hardware/scarlett-solo-3rd-gen.md), driver Focusrite Usb 4.65.5.658 (2020-06-01), re-read with `hw.ps1 devices` before the run. Opened as WASAPI shared "Speakers (Focusrite Usb Audio)", 48 kHz, 512 frames requested → 441 granted, output latency 9.2 ms. Run: `hw.ps1 check planning/app/checks/combined-e2e-journey.mjs --real-device=Focusrite` (62/63 checks; steps 1-9 unchanged).

| Step | Verdict | Evidence |
|---|---|---|
| 10. Device disconnect | FAIL (one check) | `debugUnplug(false)` during playback: device state `disconnected` (reason "device removed (simulated)"); `debugUnplug(true)`: state `open` (reason "device reconnected"); transport kept playing on the device clock (position 70560 → 447892, clockSource `device`, xruns 0); no crash; project hashes unchanged. **Finding:** the Music Video studio shows NO disconnect notice (no audio status line, no toast; screen text has no "Disconnected"/"unavailable"). The standard status line exists only in the Music studio and the device setup dialog |
| 11. Deadline misses + memory | PASS | 10.00 s playback on the device clock from the Music Video studio: callbackOverruns 0, lateCommands 0, missingFrames 0, xruns 0 over 1201 blocks; cpuPeak 0.0016. Memory before/after: renderer heap 20/20 MB, main 132/132 MB, audio service 29/29 MB. Engine `tracks: 0` (song not loaded into the engine from the Music Video studio, known 1.6.12 finding): the counters cover an empty graph on the real device |

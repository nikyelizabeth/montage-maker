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

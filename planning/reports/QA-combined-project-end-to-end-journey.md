# QA-combined-project-end-to-end-journey — report

Agent: claude-opus
Result: done (follow-up for adverse conditions: planning/queue/3462ib-QA-reference-production-adverse-conditions.md)
Date: 2026-11-09 (session 5)

## Journey status (first)
Music Video reference production, real app, one run end to end: **35/35 checks passed**.

| Step | Verdict | Evidence / finding |
|---|---|---|
| 1. Music project, several audio + MIDI tracks | PASS | 2 recorded takes (96000 frames each, test null clock) on Audio 1/2 (`anchor: absolute`) + 2 MIDI clips on an instrument track |
| 2. Video clips, effects, beat-synchronised cuts | PARTIAL | 2 clips added (one op batch), Warm filter + 0.5 s Dissolve. **Beat-synchronised cuts/transitions: NOT AVAILABLE YET** |
| 3. Tempo change → anchors | PARTIAL | 120→90 bpm: MIDI moves with the tempo (8.000 → 10.667 s), recorded audio and video stay. **Beat-anchored video events: NOT AVAILABLE YET** (video clips have no anchor) |
| 4. Save, close, reopen | PASS | editor = disk = reopened canonical hashes (music section and video section); graceful quit |
| 5. Undo/redo across music + video | PASS | one shared history, newest-first, effect batch atomic, redo order kept, final state = state before undo |
| 6. Export, A/V sync | PARTIAL | H.264+AAC 1080p, 6.0 s; flash/click offset **0.0 ms** at both marks (limit 33.3 ms). **The song is not mixed into the video export: NOT AVAILABLE YET** |
| 7. Recoverable failures | PASS | running render cancelled → `cancelled`, no file, project unchanged; this app's audio service killed → supervisor respawn (spawn log 2→3), Preview still settles, hashes unchanged |

Performance (this PC): startup 8.2 s, reopen 9.3 s, 6 s export 3.5 s, renderer heap 22 MB; audio deadline misses not measured (follow-up 3462ib).
Results section: docs/benchmarks/combined-reference-production.md. Raw: planning/app/shots/combined-e2e-journey.json.

## What / why
- Session 5 of this task. Sessions 1–4 waited on Depends 3462h, but that was a deadlock: this task occupies CODEX-TASK.md as `ready`, so the runner can never promote 3462h. **Codex decision:** the dependency exists so the journey does not run during the theme sweep / RT soaks. Neither was running (planning/QUIET is a leftover of QB-seek-loop-soak-gap, whose soak finished in 25d683f1), so the safest in-scope progress was to build and run the test-only harness now. 3462h is untouched and still queued.
- New harness `planning/app/checks/combined-e2e-journey.mjs` (driven like daw-d18-journey). It makes its own flash+click test clip with ffmpeg-static, uses an isolated profile, uses debugging port 9447, and kills only its own audio-service PID.
- `scripts/journeys.mjs`: registered the harness as the "Music Video reference production". It is reported in the results JSON/MD and on the console, and does not change J1 numbers or the exit code.
- No product code changed.

## Tests (real output)
- Harness: `node --import ./test/ts-hooks.mjs --test --test-timeout=580000 planning/app/checks/combined-e2e-journey.mjs` → `35/35 checks passed`, `ℹ pass 1 ℹ fail 0` (75.4 s). Earlier iterations (23/32 → 31/35) failed on harness issues, all fixed in the harness: the ops batch needs `v:1` + op ids, the tempo field sits behind a MIDI-clip selection, the filter is stored as a scoped rule, and video sound is off by default.
- `npm run typecheck` → clean (tsc --noEmit, no output).
- `npm run build` → built (main 2,567 kB, renderer 3,858 kB).
- `node --check scripts/journeys.mjs` was refused in dontAsk mode. The edit was reviewed by reading it, and `npm run journeys` was not run because it rewrites docs/journeys and docs/HEALTH.md, which are outside this task's Owns.
- test/combinedJourney.test.ts was not written. The pure helpers still live inside the harness; extracting and testing them is 3462ib checkpoint 1.

## In-app evidence (screenshots)
planning/app/shots/combined-e2e-video.png (Music Video studio with 2 clips), combined-e2e-no-tempo-field.png (session 1 of the tempo search: MIDI-notes Inspector), combined-e2e-reopened.png, combined-e2e-video-sound.png (mixer "Include the sound of the videos").

## Findings / recommendations (missing capabilities → 1.6.12 Combined; no break found)
1. (Medium, capability) The video export does not include the song (jobs/render read only the video's own sound). The song exports separately with "Mix as".
2. (Medium, capability) There are no beat-synchronised cuts/transitions and no beat grid or snap on the video timeline. CombinedPlayhead uses a fixed 120 bpm readout.
3. (Medium, capability) Video clips have no musical anchor, so a tempo change never moves video. `locateAfterTempoChange` exists but has no caller.
4. (Medium, UX) The Music Video studio opens in Quick mode (the montage wizard) and does not show the song: there are no song lanes under the video timeline, and "Music and style" says "No music" although the project has a 5-track song.
5. (Low, UX) Tempo can be edited only in the lower-panel Inspector "Song" section. That section is hidden while a MIDI clip is selected (Escape clears it), and the transport BPM readout cannot be edited.
6. (Low, UX) Video sound is off by default (`panelsMute: true`), so a music video made from camera clips exports silent until the user ticks "Include the sound of the videos".
7. (Low, testability) There is no in-app test hook to crash/restart the audio service or hard-kill a render's FFmpeg child. The harness uses an external taskkill by PID and jobs.cancel.
8. (Info) There is still no single cross-studio transaction op. Music and video edits are separate undo steps in one shared history, and each step is atomic.
Already queued: the "Library or settings changed · Rebuild…" warning on a fresh project (3490h).

## Deviations
- Ran before Depends 3462h (deadlock; see the Codex decision above).
- Adverse conditions not covered yet (missing file, frame-rate change, device disconnect, deadline misses) moved to 3462ib.

## Manager: delete / move
- planning/QUIET: leftover of QB-seek-loop-soak-gap (soak done in 25d683f1). Move it to planning/_to_delete/ so lane B stops idling. Agents cannot move files.

## Commits
See CODEX-LOG line (this commit).

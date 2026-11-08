Task: DAW-B10b-journey-inapp · Result: done

Changes:
- `src/main/audioService.ts`: new optional `onSpawn` option, called just before each service process spawn (both launch paths).
- `src/main/audioIpc.ts`: with test hooks on and `MM_TEST_SPAWN_LOG` set, `onSpawn` appends one line per spawn to that file (test-only spawn counter; a packaged build ignores it).
- `planning/app/checks/b10b-run.mjs` (gitignored): journey 1 and journey 2 in-app run. `planning/app/checks/b10b-menu.mjs`: small menu-inspection helper.
- No flag, docs, HANDOFF or CHECKLIST changes (`FLAGS.musicStudio` stays off; B10d flips it).

Commits: 0340946 DAW 1.6.5: DAW-B10b-journey-inapp ... (source files only; planning/ is gitignored)

Checks:
- `npm run typecheck`: pass.
- `test/audioService.test.ts`: 12 pass, 0 fail (the native-service tests were skipped because the binary is not built in this run; the Node stub supervisor tests ran).
- Full `npm test` not run (not the last commit of the stage; B10d will).
- `npm run build`: pass (run before the in-app checks).

Agent findings: none consulted.

Deviations / open questions:
- Reopen check: `app.open()` throws "project did not open" for a music-only project, because the helper's `waitLoaded` expects a Preview engine with video media. The script catches that and compares the UI after the restart. The app restarts on the saved file (and may also restore its session), so this proves the saved music project comes back identical, but not that it was the Project > Open path in particular.
- A music-only window has no `window.__mmPreview`, so music state was read from the UI (slider values, readout, clip count, song info). The tempo/BPM text and panel layout were compared via the song-info text only. Device choice and panel layout restore were not separately checked.
- Mix as WAV was run twice to the same path (the save dialog hook returns a fixed path). The second render rewrote the file (mtime newer) and the bytes were identical (1,728,044 bytes). Comparing the render to live playback stays in the headless B10a test.
- Failure drills, protected-media temp-scan re-run and docs stay for later B10 tasks.

In-app checks (all `node planning/app/checks/b10b-run.mjs`, 15/15 pass, fresh isolated profile, dev flag override `MM_FLAG_MUSIC_STUDIO=1`):
- J1 spawn count 0 before entering Music Studio: pass.
- J1 New Music Project, two Add audio, 2 clips on 4 tracks/strips, 120 bpm 4/4 48 kHz: pass. Screenshots `planning/app/shots/165-b10-1-new.png`, `165-b10-2-arranged.png`.
- J1 play moves the playhead (11040 -> 85920 samples in 1.5 s), real engine: pass. `165-b10-3-playing.png`.
- J1 service spawned exactly once: pass.
- J1 fader and pan via keyboard change volume 0.75 -> 0.67 (0.0 -> -1.7 dB) and pan 0 -> 0.2: pass. `165-b10-4-mixed.png`.
- J1 File > Export > Mix as WAV writes a valid RIFF file; a second render is byte-identical: pass. `165-b10-5-rendered.png`.
- J1 Save, restart, reopen: tracks, clips, volume, pan, tempo identical, Music Studio shown: pass. `165-b10-6-reopened.png`.
- J2 video-only with the flag override on: 0 spawns at startup, video project opens with no music workspace or music section, export vs Preview mean diff 0.803 (max 8), spawn counter still 0 after open and export: pass. `165-b10-7-video.png`.

Manual checks needed: none from this task (sound quality is not assessable by the harness).

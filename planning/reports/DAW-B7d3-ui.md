Task: DAW-B7d3-ui · Result: partial (transport bar done and committed; import, waveform and engine sync are NOT done, see follow-up 3280g)

Changes:
- `src/renderer/src/components/music/TransportBar.tsx` (new): transport bar. Play, stop, back to start, time readout, a click-to-locate ruler (60 s from 0) with a playhead fed only by `transportState`, Loop in / Loop out / Loop on-off. While stopped it holds the last located or stopped position (transportState is only sent while playing).
- `src/renderer/src/components/music/MusicWorkspace.tsx`: mounts the bar under the status line (already behind `musicStudio`).
- `src/shared/audioPlayback.ts`: `WINDOW_SECONDS`, `LoopRange`, `rulerSample` (pure helpers for the ruler).
- `src/renderer/src/styles.css`: `.music-transport*` styles. The root class is `.music-transport`, because `.transport` is already used by a video transport bar.

Commits:
- 93928cd DAW 1.6.5: DAW-B7d3-ui part 1: transport bar in the Music Studio (play, stop, back to start, playhead from transportState, click-to-locate ruler, loop range), behind musicStudio

Checks:
- `npm run build:native`: built `native/audio-service/build/Release/mm-audio-service.exe` (and mm-rt-test.exe).
- `npm run typecheck`: passed.
- `npm run test:native`: 37 pass, 0 fail, 0 skipped (real device Odyssey G95SC: 44.1/48 kHz x 256/512 open).
- `npm test`: 1977 tests, 1976 pass, 0 fail, 1 skipped (pre-existing: CLIP tokenizer test, needs `MM_CLIP_DIR`).
- `npm run build`: passed (run after the last code change).

Agent findings: none consulted.

Deviations / open questions:
- Not done from B7d3 (moved to `planning/queue/3280g-DAW-B7d3b-import-waveform.md`):
  1. Engine sync: nothing in the renderer calls `playback.sync`, so play moves the playhead but streams no audio yet.
  2. Import ("Add audio…", drag and drop): needs a small main file-dialog IPC and a decision on how a file path maps to a `MediaRef` in the section (open question for the planner).
  3. Waveform canvas from `audio:playback:peaks`, virtualised (SH3).
  4. In-app checks for import, waveform, meters and loop wrap.
- Found and fixed during checks: the class `.transport` collided with an existing video style (ruler collapsed to 2 px); renamed to `.music-transport`. Also fixed: while stopped the playhead ignored locates; now held in the bar.
- The ruler shows only the first 60 s; no scrolling yet.
- Scratch file `planning/app/checks/b7d3-debug.mjs` (a diagnostic) is left in place: deleting it was refused by the permission layer. It is under the gitignored `planning/` folder and is not committed. Delete it by hand.
- The check `planning/app/checks/b7d3-run.mjs` is also under `planning/` (gitignored, not committed).

In-app checks (`node planning/app/checks/b7d3-run.mjs`, isolated instance, `MM_FLAG_MUSIC_STUDIO=1`):
- bar present, engine status ready: PASS (`planning/app/shots/b7d3-transport.png`)
- play: playing flag true and position advances (68160 -> 119040 samples): PASS
- stop: playing flag false: PASS
- ruler click at 50% locates to 0:30.00: PASS
- loop in at 30 s, ruler click at 75%, loop out, loop on: range set, loop highlight visible, no error: PASS (`planning/app/shots/b7d3-loop.png`)
- Import, waveform, meters: not checked (not built yet).

Manual checks needed:
- Audible output of play once the engine sync exists (follow-up 3280g). Not checkable headless.
- Real-device check of the transport against the audio output (latency feel).

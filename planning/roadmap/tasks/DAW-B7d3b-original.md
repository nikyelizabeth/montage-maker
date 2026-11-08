# Task

Status: blocked
Model: haiku
Id: DAW-B7d3b-import-waveform

## Goal
B7d part 3, continued (follow-up to DAW-B7d3-ui part 1, commit 93928cd). Part 1 delivered the transport bar in the Music Studio: play, stop, back to start, a playhead driven by `transportState`, click-to-locate on the ruler and a loop range, all behind `musicStudio`. Still missing from B7d3 and to be done here:

1. Sync the music section to the engine before play. Nothing in the renderer calls `window.api.audio.playback.sync` yet (grep: no callers), so play moves the playhead but no audio is streamed. Call it when the section changes (debounced), passing the media refs the clips use.
2. Import: "Add audioâ€¦" (the `music.addAudio` command in `src/shared/workspaceMode.ts`) and drag from Library/Media. The file dialog needs a small main IPC (dialog filtered to audio extensions, returns refs) â€” this is a main change beyond B7d2, so it is in scope here only if it stays a small handler; otherwise split it into 3280h. The placement uses `audio:playback:import` (by reference, no copy) and turns each returned item into an `addClip` command (`src/shared/music/model.ts`, `MusicCommand`). Open question for the planner: how a file path maps to a `MediaRef` (`kind: 'project' | 'library'`) in the section; decide before writing the code (senior-engineer design review is allowed for this one).
3. Waveform canvas per clip from `audio:playback:peaks` (int16 min/max pairs), virtualised (SH3): only clips in the visible window are drawn.
4. In-app checks (planning/app/checks/, pattern in b7d3-run.mjs): import a WAV from planning/spikes/tm (or a generated WAV from the test fixture folder, if one exists), waveform drawn, play moves the playhead and meters move, loop plays and wraps, click on the ruler locates. Screenshots in planning/app/shots/.
5. Native checks: `npm run build:native` then `npm run test:native` (must run, not skip).

## Notes from DAW-B7d3-ui part 1
- `transportState` is sent only while playing; the bar holds the last located/stopped position while stopped (see `TransportBar.tsx`). Keep that rule when adding meters or waveform playheads.
- The `.transport` class is already used by a video transport bar in `styles.css`; the music bar uses `.music-transport`. Do not reuse `.transport*` names.
- Ruler shows 60 s from 0 (`WINDOW_SECONDS` in `src/shared/audioPlayback.ts`); scrolling is not done yet.

## Scope limits
Music UI stays behind `musicStudio`. Do not change the protocol or the native service in this task; if one is needed, write a note in the report and stop that part.

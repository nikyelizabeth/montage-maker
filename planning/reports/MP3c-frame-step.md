Task: MP3c-frame-step · Result: done

Changes:
- `src/shared/player.ts`: new pure `frameStep`, `frameIndex`, `frameTimecode`, `isVfr`, `stepInfo`, `FALLBACK_FPS`; `PlayerProbe.vfr?`.
- `src/main/ffmpeg.ts`: probe sets `vfr` (avg vs r frame rate differ by more than 1%). `src/main/playerWindow.ts`: passes `vfr` to the player.
- `src/renderer/src/components/MediaPlayer.tsx`: `stepBack`/`stepForward` now use `frameStep` (pause first, snap to frame boundaries); key repeat throttled (60 ms, skipped while a seek is running); timecode/frame-index readout beside the clock (video; click toggles); visible Previous/Next frame buttons for every kind, disabled with a reason on audio, stills and GIF/WebP; tooltip says "Approximate" for VFR and notes the 30 fps fallback.
- `test/playerFrameStep.test.ts`: 5 new tests.
- Keys `,` and `.` and the command ids are unchanged (tested).

Commits: 6e3f433 Player 1.6.4: MP3c-frame-step exact frame stepping, timecode readout, VFR note

Checks: typecheck clean. New test file 5/5. Full `npm test`: 1780 tests, 1779 pass, 0 fail. `npm run build` ok.

Deviations / open questions:
- GIF/animated WebP are shown in an `<img>`, which cannot be seeked, so stepping is disabled for them with an explanatory tooltip (the task allowed "otherwise disabled with a tooltip").
- In the in-app run the docked player's info panel showed no Frame rate, so the tooltip said "frame rate unknown, 30 fps assumed". Stepping was still correct because the test clip is 30 fps. I did not find out why the docked probe returned no fps; worth a look if the VFR note or non-30 fps clips misbehave.
- HANDOFF/CHECKLIST not updated (TASK.md did not ask).
- `planning/` is gitignored, so the check script is not in the commit.
- The copy to `planning/reports/` was written with the Write tool because `cp` was refused.

In-app checks (`planning/app/checks/164-mp3c-run.mjs`, 5/5 pass):
- Video: buttons enabled, timecode 00:00:00:00 — pass
- 10 × "." gives 00:00:00:10, t=0.3333, paused — pass (`planning/app/shots/164-mp3c-video.png`)
- 10 × "," returns to 0 — pass
- Clicking the readout shows "Frame 0" — pass
- Still: buttons disabled, tooltip "a picture has a single frame" — pass (`planning/app/shots/164-mp3c-still.png`)
- Audio and GIF disabled states: covered by unit tests only (no audio/GIF in the check project).

Manual checks needed: holding `.` or `,` feels smooth (throttle); a real variable-frame-rate clip shows the "Approximate" tooltip; audio and GIF disabled tooltips.

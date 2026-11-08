Task: MP3b-ab-repeat · Result: partial (all done except the audio-file in-app check: no audio fixture exists)

Changes:
- `src/shared/player.ts`: pure `snapToFrame`, `abRange(a,b,duration)` (A only → A..end; B≤A rejected; end clamp), `abLoopTarget(t,a,b,fps)` (frame-snapped jump to A once B is reached), `AB_HELP` text; `player.abRepeat` and `player.clearMarks` added to `PLAYER_COMMAND_IDS`.
- `src/shared/commands.ts`: `player.abRepeat` (key `A`) and `player.clearMarks` (key `Shift+X`). The proposed `R` is already `player.repeatAll`, so I used `A`. No other `A` or `Shift+X` binding exists.
- `src/renderer/src/components/MediaPlayer.tsx`: reuses the existing marks (no second marker pair). New "A-B" button next to the other controls, and a "Clear" button shown while a mark is set. While on, a per-frame check (rAF, only while playing) jumps back to A at B. The item's `loop` attribute is off while A-B is active, so A-B wins over Loop. `onEnd` restarts at A when A-B is on (A-only case), otherwise it advances the queue as before. Range drawn on the seek bar (`.player-abrange`). A new item resets the marks and A-B as before. Marks are never persisted.
- `src/renderer/src/styles.css`: seek-bar range overlay.
- `docs/spec/2026-11-03-ui-command-map.md`: the two new command ids (a test requires it).
- `test/player.test.ts`: three tests (ranges, loop target and fps rounding, command registration).
- `planning/app/checks/164-mp3b-run.mjs`: in-app check script (not committed; planning/ is gitignored).

Commits: 551a12d Player 1.6.4: MP3b-ab-repeat A-B repeat on the Mark In/Out range

Checks: `npm run typecheck` clean. Focused tests (player, playerActions, commands) pass. Full `npm test`: 1775 tests, 1774 pass, 0 fail (1 skipped). `npm run build` OK.

Deviations / open questions:
- Key is `A`, not `R`, because `R` is already Repeat all.
- Added `player.clearMarks` (`Shift+X`, plus a "Clear" button) because the task requires "clearing marks turns repeat off" and no way to clear marks existed.
- Seeking before A plays on to B and then loops. Seeking at or after B snaps to A (the task's "snaps back at B").
- Pressing A-B with no In explains how in the player note (and the tooltip). With an In at the very end, or an Out at or before the In, it says so and stays off.
- The Open in Split / Trim path (`marked`) is untouched.
- The test clip `clip01.mp4` is 3 s long, not the 10 s in the task, so the check used A=1 s, B=3 s and an A-only mark at 1.5 s.

In-app checks (`planning/app/checks/164-mp3b-run.mjs`, 7/7 pass; results in `planning/app/shots/164-mp3b-results.json`):
- PASS no marks: A-B stays off and shows the explanation.
- PASS A=1, B=3 marked, A-B on, range drawn on the seek bar (`planning/app/shots/164-mp3b-on.png`).
- PASS playback stayed within 1..3 s over 3 wraps (max 2.996 s; after each wrap the position was 1.0 s ± 0.01).
- PASS seek past B (5 s requested, clamped to the 3 s end of the clip) snaps back into the range (1.34 s).
- PASS Loop on + A-B on: A-B wins.
- PASS Shift+X clears the marks, turns repeat off and removes the range.
- PASS A only: repeats from 1.5 s to the end (`planning/app/shots/164-mp3b-aonly.png`).

Manual checks needed:
- Repeat with an audio file (the same handlers drive `<audio>`, but there is no audio fixture in `planning/spikes/tm`; please add one or check by hand).
- Feel of the seek-bar range in each theme, and the detached player window.

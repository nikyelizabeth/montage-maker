Task: MP3g-send-range-to-timeline · Result: partial (feature done and checked; export-compare and detached-player checks not run, see below)

Changes:
- `src/shared/playerActions.ts`: action `sendRangeToTimeline` (PLAYER_ACTIONS, `parsePlayerAction`: range required for video/sound, optional for stills/GIF; `actionRefusal`); pure `rangeToClipTrim(range, fps, duration)` (whole frames, kept inside the media, null when under a frame).
- `src/shared/montage/edit.ts`: `rangeTarget` (selected clip's panel, else first own panel of the scene under the playhead; before the first clip at/after the playhead, else track end; mirrors resolve to their source panel); `insertClips` items take optional `trimIn` (sets clip `in`).
- `src/shared/montage/audio.ts`: `appendMusicRange` (sound: a piece of a track appended to the music).
- `src/renderer/src/store/clipEdits.ts` `addTrimmedClip`, `store/music.ts` `addMusicRange`: one `store.edit` each (one undo step), new clip selected.
- `src/renderer/src/store/playerActions.ts`: `sendRange` handler in the existing editor-side pipeline (locked project refused; protected items by reference only, locked ones refused; item must already be in the project or Library; no project creation; stills use the range length if marked, else default length).
- `src/renderer/src/components/MediaPlayer.tsx`: menu row "Send range to timeline"; without In/Out it explains how (whole item = Add to project).
- `src/shared/commands.ts`, `src/shared/player.ts`: command `player.sendRange` (handler `MediaPlayer.actions.sendRange`, runs through the same function as the menu).
- `src/main/playerWindow.ts`: the editor window is brought forward after the action (detached player uses the same IPC route as MP2).
- `docs/spec/2026-11-03-ui-command-map.md`: row for `player.sendRange`.
- Tests: `test/playerActions.test.ts` (parse, rangeToClipTrim, command/menu wiring), `test/panelDrop.test.ts` (rangeTarget, insert with `in`, undo/redo via immer patches, JSON round trip, music range).

Commits: 35843cf Player 1.6.4: MP3g-send-range-to-timeline send the marked range to the timeline as one trimmed clip

Checks: `npm run typecheck` clean. Full `npm test` all pass (first run caught that `player.sendRange` had no matching `actions.sendRange` key, so the command would have been a no-op; fixed). `npm run build` ok.

Agent findings: none consulted.

Deviations / open questions:
- Clip in/duration snap to the project render fps, not the media's own fps (the request carries no source fps); within one frame of the marks either way.
- Undo/redo and save/reload are tested on the pure arrangement ops (immer patches, JSON) and in the app for undo/redo; I did not run a real save-and-reopen of a project with a sent clip.
- A file not yet in the project/Library gets "Add this file to the project first" (no hidden import).
- Sound goes to the end of the music (music clips run back to back, so there is no playhead position). The first send turns the track list into editable music clips, like other music edits.
- HANDOFF/CHECKLIST not updated (TASK.md did not ask).
- Not done: export compare of the sent clip vs the range (the clip is an ordinary `in`/`duration` clip, the same fields split/trim already export); detached-player check in the app; sound and protected-item checks in the app.

In-app checks (`planning/app/checks/164-mp3g-run.mjs`, 4/4 pass; fixture clip01 is only 3 s, so the range was 0.5-2.5 s):
- No marks: explains how, nothing added: PASS
- Send 0.5-2.5 s: one new clip, in 0.5, length 2 s: PASS (`planning/app/shots/164-mp3g-sent.png`)
- Undo removes it in one step: PASS
- Redo restores it with the same trim: PASS (`planning/app/shots/164-mp3g-redo.png`)

Manual checks needed: detached player sending a range (same IPC as MP2, not exercised here); a 2-5 s range on a longer video; sound range; export of the sent clip equals the range; protected item while locked/unlocked; save, close and reopen the project.

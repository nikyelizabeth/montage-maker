Task: DAW-B7d3c-import-waveform · Result: blocked (no code changed, no commit; the planner's decision 1 does not match the code)

Changes:
- none

Commits:
- none

Checks:
- none run (no code changed).

Agent findings:
- none consulted.

Deviations / open questions:
- **Decision 1 conflicts with the code, so I stopped instead of guessing.** It says to add imported audio to `project.media` "through the existing media-add path" and to label audio-only items in the video Media panel. In this codebase:
  - `MediaItem.kind` is `MediaKind = 'image' | 'gif' | 'video'` (`src/shared/types.ts:21,230`). There is no audio kind. Adding one means touching every kind switch in preview, export, panel assignment, thumbnails and scan, and a new kind in saved projects. That is a project-format change, which the decision rules out.
  - The existing scan/import path already routes audio files elsewhere: `onScanPage` in `App.tsx` (~line 812-832) appends them to `project.audio` (`AudioTrack`: id, path, duration, gain, mute, eq), not `project.media`. The Library's "add as music" (`addAssets`, App.tsx:919) does the same. So audio never reaches the Media panel today, and the "Audio" label/filter is not needed.
  - The obvious alternative is to resolve `{kind:'project', id}` against `project.audio[].id`. That needs no format change, but `project.audio` is the **video's background-music list**. A file imported in the Music Studio would also be mixed into the video export and preview as a music track. I won't decide that product question myself.
- Planner choice needed (one of):
  A. `{kind:'project'}` refs resolve to `project.audio` ids, accepting that imported audio also appears as video background music (the user can remove it there). Smallest change.
  B. Same, but add an optional flag on `AudioTrack` (e.g. `musicOnly: true`) that preview and export skip. Needs a small, backward-compatible change in the video audio mix code and in the Audio panel list.
  C. Add `'audio'` to `MediaKind` as originally decided, with a migration and all-switch audit. Largest change; needs a senior-engineer design pass.
  I recommend B.
- Verified facts for whoever writes the follow-up:
  - Decision 2 is already possible: `window.api.pickFiles('audio')` / `media:pickFiles` has an 'audio' kind (`src/main/index.ts:1378`, preload line 138), so no new IPC is needed.
  - `music.addAudio` (`workspaceMode.ts:79`) has no handler in `commands.ts` or `App.tsx` (decision 3 still open).
  - The scan flow adds items asynchronously (page events, ids from `onScanPage`), so the import handler must wait for the scan-done event to get the new ids before calling `audio:playback:import` and `addClip`.
  - `window.api.audio.playback.sync/importRefs/peaks` exist in preload; nothing in the renderer calls them yet.

In-app checks:
- none (no clip can be created before the mapping is settled).

Manual checks needed:
- none yet. After the decision: import a WAV via the dialog and drag from Library, waveform, play with meters, loop wrap, ruler locate.

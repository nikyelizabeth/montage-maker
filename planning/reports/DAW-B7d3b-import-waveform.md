Task: DAW-B7d3b-import-waveform · Result: blocked (no code changed, no commit; one planner decision needed first)

Changes:
- none

Commits:
- none

Checks:
- `npm run build:native`: passed (mm-audio-service.exe, mm-rt-test.exe built).
- `npm run test:native`: 37 pass, 0 fail, 0 skipped (real device Odyssey G95SC, 44.1/48 kHz x 256/512).
- `npm run typecheck`: passed (no code changed; run as the baseline).
- Full `npm test` and `npm run build`: not run (nothing to check beyond the baseline).

Agent findings:
- none consulted.

Deviations / open questions:
- Blocking decision: how an imported file becomes a `MediaRef` (TASK item 2). The code today:
  - `MediaRef` `{kind:'project', id}` keys on `Project.media[].id` (the video Media list, `src/shared/types.ts`). Nothing in the music code adds to it yet.
  - `{kind:'library', id}` keys on a Library asset id; protected items are `mmlib:<uuid>` references (`src/shared/library.ts`).
  - Sync (`audioPlayback.ts` `mediaKey`), peaks and missing-media checks all key on these ids, so `project:<id>` must resolve to a path through `project.media`.
- Recommendation (my pick, for the planner to confirm): imported local files are added to `project.media` through the existing media-add path (probe and thumbnail included), then referenced as `{kind:'project', id}`. Library drops use `{kind:'library', id}`. The cost is that audio files then show in the video Media panel, which needs a filter or a clear label. The alternative is a music-only media list inside the section, which is a project-format change with a migration.
- Second decision: the file dialog is a new IPC surface (`audio:playback:pickFiles`, filtered to audio extensions). CLAUDE.md requires a senior-engineer design review before new IPC surface. I did not run it, because TASK says to decide the mapping first.
- Found while investigating: `music.addAudio` appears in `src/shared/workspaceMode.ts` (line 79) but has no handler in `src/shared/commands.ts` or `App.tsx`. The menu entry would do nothing. Also `audio:playback:import` (main) already exists and returns items with `start`, `lengthSamples`, `channels` and `sourceRate`, so only the renderer `addClip` mapping and the dialog are missing.
- Items 1 (sync) and 3 (waveform) depend on the same mapping. Without an import, no clip exists and nothing can be shown or played, so I did not write them.

In-app checks:
- none run. Nothing can create a clip until the import decision is made, so there is nothing to check (waveform, playhead moving with meters, loop wrap, locate).

Manual checks needed:
- After the decision: import a WAV via the dialog and drag from Library, then check the waveform, play, loop and ruler locate in the app.
- Confirm that the native checks above are still fine after the import work (they are unaffected so far).

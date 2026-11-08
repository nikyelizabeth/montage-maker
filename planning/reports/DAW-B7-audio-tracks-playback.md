Task: DAW-B7-audio-tracks-playback · Result: blocked

Changes: none (no source edits were made).

Commits: none

Checks: not run (nothing was implemented).

Deviations / open questions (why blocked, nothing guessed):
1. Scope is too large for one unattended run. B7 needs several connected pieces, none of which exist yet:
   - protocol v2 (`src/shared/audioProtocol.ts`) has no commands for clip or PCM loading/streaming, or for loop range. Binary frame type 1 is only "reserved".
   - C++ changes in `native/audio-service` (clip reader with preload ring, fades and gain, loop) plus a native rebuild.
   - main-side FFmpeg decode, resample and downmix with backpressure.
   - a peak-cache worker with encryption handling for protected media.
   - renderer waveform and import UI.
   - four test groups, including the protected-media plaintext scan and the renderer-busy test.
   This is a multi-session design and build. The CLAUDE.md trigger for `senior-engineer` (new IPC, protected media, cache, preview pipeline) clearly applies, and TASK.md did not request that consultation. I did not run it unattended.
2. The working tree has uncommitted changes that belong to another task (ARCH-2: `docs/spec/2026-11-04-timing-model.md`, `src/shared/music/model.ts`, untracked `analysis.ts`, `automation.ts`, `check.ts`, `midiVisual.ts`, `test/musicArch2.test.ts`). The B7 commit message and "one focused change per commit" would mix the two. Please commit or shelve those first.
3. HANDOFF's "Exact next step" says 1.6.2 UI cleanup, which differs from this task. The log shows work already at 1.6.5 / ARCH-1, so HANDOFF looks stale. CLAUDE.md says the docs win. Please confirm B7 is the intended next task.
4. The task refers to "task 3260" (edit ops) and the ADR `planning/queue/3210-DAW-B0-engine-adr.md`. I did not verify they are present, because I stopped before implementing.
5. `mkdir -p planning/reports` was refused in this mode, so this copy was created with the Write tool instead.

Suggested split for the planner (each part is committable and testable):
- B7a: protocol additions (clip load/stream chunks, loop, locate) and the pure planner, resample and downmix modules with `test/audioStream.test.ts`.
- B7b: native clip playback in the service, headless bit-exact, loop, fade and missing-media tests.
- B7c: protected-media path (in-memory stream only) with the temp-folder scan and key-leak tests, and the peak-cache worker.
- B7d: renderer import, waveform canvas, transport UI, in-app checks and screenshots.

In-app checks: none.

Manual checks needed: none yet.

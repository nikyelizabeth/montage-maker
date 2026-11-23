## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (3D-assets-export-c export feed)
Done: checkpoint 1 (stdin pipe chain in overlays.ts, render.ts sites, sealed refusal, tests 4/4)
Next action: none here; checkpoint 2 (import call site) is queued as 2150a12d-3D-assets-export-d.md
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
Model: opus
Agents: claude
Id: 3D-assets-export-c
Release: 1.8.4b
Lane: A
Size: medium
Overlap-ok: yes
Depends: 3D-assets-export-b
Owns: src/main/render.ts (3D layer input hook only); src/main/overlays.ts (one rawvideo/pipe chain for threeD layers); src/main/scene3dImport.ts; test/scene3d-export*.test.ts; docs/MAP.md; planning/reports/3D-assets-export-c.md
Must-not-touch: viewport/inspector UI (3D-UI); docs/automation/exposed-commands.json; FBX; network downloaders; OBS/libobs; stable checkout/data; runner scripts
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/scene3d-export*.test.ts; one export test with a threeD overlay (frame count, size, cancel leaves no files)

# Goal
Connect what 3D-assets-export-b delivered to the running export and to the project.
1. Export feed: in `layersPlan` (overlays.ts) a `Layer`/overlay with `threeD` becomes a chain whose input is the RGBA rawvideo from `feedFrames` (src/shared/scene3d/frameFeed.ts) piped to the existing FFmpeg overlay path (no second encoder). Protected projects: frames are derived from protected media, so they go through the sealed scratch path (scratch.ts / `registerScratchInputs`) or a stdin pipe, never a plain file in `work`. Cancel stops the feed and removes nothing else.
2. Import staging command: `stageModelImport` (src/main/scene3dImport.ts) is called from the existing media-import flow; result stored as project media + `overlay.threeD`; `notes` shown to the user. Register any new command held, not exposed.
3. Parity: export frame 0..N bytes equal `renderFeedFrame` with the same options for a 3D overlay.

# Checkpoints
1. Pipe/sealed-scratch design note (senior-engineer, once) then the chain in overlays.ts. Done when an export test with a threeD overlay produces the expected frames and no plain file in `work` for a protected project.
2. Import staging call site + test with a protected-project fixture.
3. typecheck, docs:map, commit.

# Manager decisions
- Pure feed, staging, texture decode and limits already landed (3D-assets-export-b); this task is wiring only.
- Safest option for protected projects: stdin pipe or sealed scratch; if neither fits, refuse 3D layers in protected exports with a clear message rather than write plain frames.

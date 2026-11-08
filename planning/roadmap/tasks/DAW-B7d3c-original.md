# Task

Status: blocked
Model: sonnet
Id: DAW-B7d3c-import-waveform

## Goal
Finish DAW-B7d3b (import, waveform, sync) with the planner's decisions below. Original scope: planning/roadmap/tasks/DAW-B7d3b-original.md; its blocked report: planning/reports/DAW-B7d3b-import-waveform.md (read both).

## Planner decisions (2026-11-04 18:00)
1. MediaRef mapping: imported local files are added to the project's shared media list `project.media` through the existing media-add path (probe + thumbnail), and clips reference them as `{kind:'project', id}`; Library drops use `{kind:'library', id}` (protected items stay `mmlib:` references). No new music-only media list and no project-format migration. This matches "one project, multiple workspaces" and the SA4 asset model. In the video Media panel, audio-only items get a clear "Audio" label and the panel's existing filters (or a simple All / Video / Images / Audio filter) so they don't clutter video work; nothing is hidden or lost.
2. File dialog: reuse the existing media-import dialog/IPC with an audio file-type filter instead of adding a new IPC surface. Only if that is impossible, add one narrowly scoped handler via guardedHandle (fixed extension list, returns paths validated in main) and record why; in that case a senior-engineer review is allowed once and its findings go in the report.
3. Wire the `music.addAudio` command (src/shared/workspaceMode.ts) to a real handler in commands.ts/App.tsx so the menu entry works; it must not appear enabled while it does nothing.
4. Then do the remaining items: renderer addClip mapping from `audio:playback:import` results, sync, waveform from the peak cache, in-app checks (import WAV via dialog and drag from Library, waveform, play with meters, loop wrap, ruler locate), behind musicStudio.

Commit finished work on develop ("DAW 1.6.5: DAW-B7d3c ..."), run the relevant tests and npm run test:native, report partial honestly.

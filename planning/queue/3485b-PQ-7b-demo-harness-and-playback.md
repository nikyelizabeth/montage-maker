# Task

Status: queued
Model: sonnet
Agents: claude
Id: PQ-7b
Release: 1.6.9 platform quality (follow-up of PQ-7 checkpoint 1-2)
Lane: A
Size: medium
Depends: PQ-7
Owns: planning/app/checks/pq7b-whats-new-demo.mjs, planning/app/shots/pq7b-*, docs/help/whats-new.md, docs/DAW-FEATURE-MATRIX.md, planning/reports/PQ-7b.md, planning/CODEX-REPORT.md, planning/CODEX-LOG.md
Must-not-touch: src/main/*, src/shared/music/* (beyond reading), src/renderer/src/App.tsx (unless a harness-found defect needs a one-line fix, reported as a deviation), stable 1.2.0 paths, planning/queue/ (other than this file), CODEX-TASK.md Status line only

## Goal
Finish the PQ-7 acceptance that checkpoint 1-2 could not verify here: the What's new demo opens as an unsaved copy in Music Studio with Keys and Bass tracks and MIDI clips, the original is unchanged, and the demo plays and renders on the native audio service. Record platform limits.

## Manager decisions (already made by the previous session)
- Demo = generated music section only (no media files), built by `src/shared/music/demoProject.ts` (`demoMusicSection`), opened by `openMusicDemo` in App.tsx as `store.load(... music: demoMusicSection())` with no file path, so no project file is overwritten.
- What's new lists only features that are built in this build (`src/shared/whatsNew.ts`). Sound depends on the audio service; the dialog says so.
- Video demo (`src/main/demo.ts`, C10 media demo) is unchanged; PQ-7 adds the music demo beside it rather than changing it.

## Checkpoints
1. Harness check `planning/app/checks/pq7b-whats-new-demo.mjs` (isolated MM_DATA under %TEMP%, fresh profile): open Help > What's new…, check the four items and the Open demo project button, open the demo, check Music Studio shows the Keys and Bass tracks with MIDI clips, no file path in the title, and that a previously saved project file is byte-identical before and after. Screenshots to planning/app/shots/pq7b-*.png. Done when the check passes and its output is quoted.
2. Native playback/render: run the demo through the real audio service (`planning/hw.ps1 test-native` or the existing music render check); confirm the MIDI notes sound on Keys and Bass and an offline render of the demo is non-silent. Done when the output is quoted, or the result is `blocked` with the exact missing hardware/service named.
3. Look at the screenshots next to the What's new dialog and the Music Studio view (UI reviewer step applies: list every visible difference, fix in-scope ones). Done when the difference table is in the report.
4. Help page `docs/help/whats-new.md`: replace the "not yet run" evidence line with the real check results, and note any platform limit found. Update `docs/DAW-FEATURE-MATRIX.md` only with verified statements.
5. Final checkpoint: `npm run typecheck`, `npm run build`, full `npm test` (the pre-existing RenderMixDialog controls failure may be reported as known, not fixed here unless it is in scope), `npm run docs:map:check`, then commit with subject `1.6.9 platform quality: PQ-7b ... (Claude)`.

## Rules
Follow planning/CURRENT-RULES.md. Never run `npm run dist:stable`. Isolated TEMP data only. Demo must stay licence-clean (no external media). Protected or encrypted profiles: not part of this check; do not weaken any protection test.

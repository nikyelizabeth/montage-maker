## STATE (updated 2026-11-11T07:20 by claude-opus)
Last commit: (this commit) cp2 shared compose
Done: cp1 (groupDeliverables), cp3 pure (sharedStrategy/shareFits/sharedMemMB, ExportStrategy 'shared' + label 'Made together'), cp2 (src/main/sharedOutputs.ts, render.ts sharedComposeArgs + BatchHooks.versions/onVersion/onShared/freeMemMB; test/renderSharedCompose.test.ts 3/3)
Next action: cp4 re-measure bench (render-proto/shared-bench.test.mjs with product args), full npm test + build, MAP, report, follow-up 3514nbb (jobs plumbing + Export window versions UI) + 3514nbb1 UIREVIEW
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: PERF-export-shared-compose-deliverables
Release: 1.6.11
Lane: A
Size: medium
Depends: 3514na (picture stream + planner strategy field)
Owns: src/main/render.ts (compose stage), src/main/jobs.ts (grouping deliverables of one picture), src/shared/estimate.ts (strategy 'shared'), test/renderShared*.test.ts (new), planning/app/checks/render-proto/, planning/reports
Must-not-touch: export defaults, project format, encoder args, preview/export parity tests, Export window UI (separate UI task), protected-media rules

# Goal
ADR-004 decision 2 (measured: 4 deliverables of one picture â€” 1080p, 720p small, 9:16 crop, captioned â€” 9.2 s / 79 CPU-s from one
compose + `split=4` vs 12.3 s / 103 CPU-s as separate exports; every output bit-identical; peak RSS 2.2 GB vs 1.1 GB).
When one job has several deliverables that share the same composed picture (same scenes, differing only in a per-output
scale/crop/caption filter, encoder or quality), compose once and feed N encoders in one FFmpeg. Design: RENDER-ARCHITECTURE.md Â§4, Â§5.

# Checkpoints
1. Grouping (pure): deliverables with equal picture-source key (scene keys before the per-output filter) form one group; others stay
   separate. Done when: unit test for grouping incl. different layouts (never grouped) and protected + unprotected mix (never grouped).
2. Shared compose: one ffmpeg, `split=N`, per-output filter + encoder + audio copy, each output `.part` â†’ validated â†’ renamed; any
   failure falls back to one-after-another for the remaining outputs. Memory guard: `sharedMemMB(n, pixels)` (prototype planner.mjs)
   â‰¤ 60 % of free memory, else one after another. Done when: decoded-MD5 test shows each shared output equals its separate export.
3. Planner strategy 'shared' with the plain reason ("N versions are made from one pass over the panels." / low-memory reason). Done when:
   estimate test covers shared vs low-memory fallback.
4. Re-measure (graph-bench + one real fixture copied to %TEMP%), full `npm test` + `npm run build` before the last commit, MAP regenerated.
   A UI task to request several deliverables from the Export window goal list (+ its UIREVIEW file) is written as a follow-up, not built here.

# Manager decisions (already made in 3514n)
- Hardware encoders: share only when the scheduler grants N sessions (NVENC session limit); else CPU outputs share, hardware ones run alone.
- Safest fallback is today's path (one after another).
- No lossless master.

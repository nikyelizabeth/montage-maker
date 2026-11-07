# Task

Status: queued
Model: sonnet
Id: DAW-D13b3
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: medium
Depends: DAW-D13b2 cp1 (commit b1ca8aa) and its cp3 help page (partial)
Owns: src/renderer/src/components/music/SampleSlices.tsx, src/renderer/src/components/music/SamplerEditor.tsx, src/shared/music/sampleSlices.ts (pure slice-range helpers only), test/sampleSlicesAudition*.test.ts, planning/app/checks/codex-sample-slices-audition.mjs, docs/help/music/sampler.md, docs/help/music/images/, docs/HANDOFF.md, docs/CHECKLIST.md, planning/reports/DAW-D13b3.md
Must-not-touch: src/main/audio* native code and audio thread, src/main/protected*, src/main/library/protect.ts, src/shared/music/analysis.ts validation rules, planning/CODEX-TASK.md except Status line, runner files

## Goal
Finish DAW-D13b2 (partial). What is left: slice audition (cp2) and the remaining help and stage-close items (cp3). Done only when a user can audition one slice of a sample from the sampler editor without changing the project, and the protected case writes no plaintext.

## Why this is split out
DAW-D13b2 cp2 stopped before any code: the existing sampler wire (`WireSamplerZone` in `src/shared/audioProtocol.ts`) has `startOffset` but no end offset, and the only route that plays the sampler is the transport on the project section (`audio:playback:sync`, `audio:transport`, `src/main/instrumentLive.ts`). Playing one slice needs a decision on how the audition reaches the sampler without touching the project or the user's transport. That is a new audio/IPC route, so it needs a design review first.

## Manager decisions (already made)
- Storage and commands are DONE and reused: `setZoneSlices`, `sliceZoneEqual`, `sliceZoneOnset` (`src/shared/music/samplerEdit.ts`); `sanitizeSliceMarkers`, `sliceRanges` (`src/shared/music/sampleSlices.ts`). `slices` never reaches the audio wire or patch export.
- One-shot conversion (`sliceAsOneShot`) is NOT in this task and no one-shot control is exposed. It needs a wire end field (audio protocol and native) with its own senior-engineer review.
- Audition plays one slice through the sampler path. It must not create, rename or save a project, and must not replace the user's loaded section without restoring it.
- Protected sample audition uses the protected playback path. No plaintext file and no shared-cache entry may be created.
- The waveform for protected samples comes from the existing peaks path, whose peaks stay in the encrypted waves cache (`src/main/audioSources.ts`). This was decided in DAW-D13b2 cp1 and is kept.
- The peaks loader in `SampleSlices.tsx` is a copy of `peaksOf` in `ArrangementLanes.tsx`, because ArrangementLanes is outside this task's Owns. Sharing it is a later cleanup.
- Marker styling is inline because `styles.css` is outside Owns. A CSS pass is a later UX task.
- Onset slicing stays disabled with "No analysis yet for this sample." until an analysis store exists. Do not invent onsets.

## Checkpoints (each: typecheck + focused tests, then commit `1.6.8 DAW: DAW-D13b3 cpN ... (Claude)`)
0. Senior-engineer design review (written design only, once). Brief it with: the two candidate audition routes (a: a temporary one-note section through `audio:playback:sync`; b: a note whose duration equals the slice length, with `startOffset` on the existing wire, and note-off as the end), the protected path in `audioSources.ts`, and the question of which route leaves the project and the transport untouched. Done when: the decision and the reason are written in planning/reports/DAW-D13b3.md. If the review says a new wire field or IPC is needed, record it and stop at this checkpoint with `Result: blocked`.
1. Audition of one slice through the chosen route, from a Play/Audition button per slice in `SampleSlices.tsx`. Done when: `planning/app/checks/codex-sample-slices-audition.mjs` (run with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-sample-slices-audition.mjs`) shows, with the real output quoted: the session project is identical before and after the audition; the render peak is above the silence threshold for the deterministic fixture; a protected sample case writes no plaintext file in the isolated data folder and no shared-cache entry. Record device limits: this environment has no audio device ("Audio: unavailable"), so hardware sound is unverified.
2. Help and stage close: add an audition paragraph to `docs/help/music/sampler.md` (replace the "not played separately yet" wording only for what is now true), update docs/HANDOFF.md and docs/CHECKLIST.md for the DAW-D13b stage, then run `npm test` and `npm run build` once before the last commit. Done when: both are quoted in the report.

## Commit rule
One commit per checkpoint on develop, subject ending `(Claude)`. Report: planning/reports/DAW-D13b3.md with real command output. Run `senior-engineer` only at checkpoint 0. Do not run `qa-engineer` unless the whole 1.6.8 DAW stage is closed.

## STATE (updated 2026-11-07 by Claude)
Last commit: a961f547 (cp1 commit pending)
Done: cp1 (design + senior-engineer review recorded in planning/reports/DAW-D13c2-design.md)
Next action: cp2 pure reader src/main/library/samplePacks.ts (parsePackManifest) + test/samplePacks.test.ts following the design's review section.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: DAW-D13c2
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: large
Depends: DAW-D13c cp1-cp5a done (commits 637dd477, a20ca62e, e06d9625, e3929100, a961f547; report planning/reports/DAW-D13c.md)
Owns: src/main/library/samplePacks.ts (new, pack manifest index only), src/main/library/service.ts (IPC registration of the pack index only), src/preload/index.ts (pack index methods only), src/shared/music/sampleSlices.ts (loop helpers only), src/shared/music/analysis.ts (loop analyser id/rules only, reviewed), src/shared/music/model.ts (sampler zone loop fields only, reviewed), src/renderer/src/components/music/SampleBrowser.tsx, src/renderer/src/components/music/SamplerEditor.tsx (loop control and pack panel only), test/sampleSlicesLoop*.test.ts, test/samplePacks*.test.ts, planning/app/checks/codex-sample-browser-*.mjs (protected and pack checks), docs/help/music/sampler.md, docs/HANDOFF.md, docs/CHECKLIST.md, planning/reports/DAW-D13c2.md
Must-not-touch: src/main/library/protect.ts, src/main/library/protectedAudioStore.ts, shared cache writers for protected media, src/main/audio* native code, the validation rules already in src/shared/music/analysis.ts (new rules may be added, none removed), planning/CODEX-TASK.md except Status line, runner files

## Goal
Finish what DAW-D13c left open: the pack indexing job, the loop result stored and shown when real, and the protected checks for the sample browser. Done only when each item below is either shipped with a test or recorded as deferred in HANDOFF with the reason.

## Manager decisions (already made)
- The sample browser lives inside the Sampler editor (no music sidebar exists). Keep it there.
- BPM and key stay "not analysed" until the renderer receives analysis data. The library view does not carry `analysis` today (`AssetView` omits it). Do not add a renderer path for it in this task unless it is small; otherwise leave the label.
- Loop: the pure finder `findLoop` and `LOOP_ANALYSER` {id: loop, version: 1} exist (DAW-D13c cp2). Store its result in the analysis cache only with new validation rules in analysis.ts (add, do not remove). Zone fields `loopStartSample`/`loopEndSample` are optional. The loop control stays hidden when there is no stored loop.
- Pack indexing: a new IPC and a job are an architecture change. Before writing code, run the `senior-engineer` review once on the written design (IPC name, job, cancel, what is read from the pack). Then implement. The design must read only the pack's manifest; packs are never extracted or read in full unless the user asks.
- Protected samples: audition, analysis and indexing use the private location only. Nothing protected enters the shared cache.
- Never guess a licence: show the licence text from the pack manifest, or "Licence not stated".

## Checkpoints (each: typecheck + focused tests, then commit `1.6.8 DAW: DAW-D13c2 cpN ... (Claude)`)
1. Pack design: write planning/reports/DAW-D13c2-design.md (IPC names, job states, cancel, manifest fields, size and count limits). Run the `senior-engineer` agent once on it. Record accepted findings. Done when the review is recorded.
2. Pack index pure reader: parse a pack manifest (name, file count, total size, licence) with caps and malformed-input refusal; tests with fixtures. Done when the unit test passes for valid, missing-licence, malformed and over-cap manifests.
3. Pack index job: cancellable job in main over the reader, IPC, preload method, panel "Index pack" in SamplerEditor or SampleBrowser. Done when a test covers cancel and the result is shown with size and licence.
4. Loop stored and shown: analyser result in the cache under `loop` v1, validation rules, zone fields, loop control hidden without a stored loop. Done when the unit test shows a fixture loop is stored and read back, a silent file stores none, and an old-version analysis is ignored.
5. Protected checks: harness check with a protected Library item: the row shows "Locked (protected)", the drop adds a zone, no plaintext file is written, and no shared cache entry appears. Done when the harness check passes or is recorded as blocked with the reason (e.g. no protected Library fixture).
6. Close: help page (pack indexing, loop), HANDOFF and CHECKLIST for DAW-D13 stage, full `npm test` and `npm run build` once before the last commit. Record device and platform limits in the report.

## Acceptance carried from DAW-D13 (do not drop)
Sample library browser with waveform audition, sample slicing, one-shots, loop detection, key/BPM analysis, tagging, favorites, categories, drag/drop, and optional sample-pack indexing. Missing metadata shown honestly. Not complete until all clauses are met or tracked in the feature matrix. Still open after DAW-D13c: waveform audition of a whole sample from the browser (not built), key analysis (not built), loop storage (cp4 here), pack indexing (cp2-cp3 here).

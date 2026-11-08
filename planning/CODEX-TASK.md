## STATE (updated 2026-11-07 by Claude)
Last commit: (cp1 commit, see git log) 1.6.8 DAW: DAW-D13c3 cp1
Done: cp1 (library:loopFind/loopStored, src/main/library/loopFind.ts + loopFindLive.ts, test/samplePacksLoopFind.test.ts 4/4, typecheck clean; resolveMedia exported from audioPlaybackIpc.ts, one-word deviation from Owns)
Next action: cp2 Find loop button in SampleBrowser plus loop control in SamplerEditor (hidden without stored loop, apply = one undoable edit), harness check codex-sample-browser-loop.mjs.
Failing: none
Files in progress (uncommitted): none (planning/CODEX-LOG.md, ux-click-count.mjs, deleted queue files were dirty on entry and are not mine)

# Task

Status: ready
Model: sonnet
Id: DAW-D13c3
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: large
Depends: DAW-D13c2 done (commits ef096997, 5008a8b2, 168d55f2, e520bc45 and the close commit; report planning/reports/DAW-D13c2.md)
Owns: src/main/library/ (analysis cache read/write for the loop analyser only), src/main/index.ts (new `library:` analysis channels only), src/preload/index.ts (those methods only), src/shared/music/sampleSlices.ts, src/shared/music/analysis.ts (new rules only, none removed), src/renderer/src/components/music/SampleBrowser.tsx, src/renderer/src/components/music/SamplerEditor.tsx (loop control and audition only), test/sampleSlices*.test.ts, test/samplePacks*.test.ts, planning/app/checks/codex-sample-browser-*.mjs, docs/help/music/sampler.md, docs/HANDOFF.md, docs/CHECKLIST.md, docs/DAW-FEATURE-MATRIX.md, planning/reports/DAW-D13c3.md
Must-not-touch: src/main/library/protect.ts, src/main/library/protectedAudioStore.ts, shared cache writers for protected media, src/main/audio* native code, validation rules already in analysis.ts, planning/CODEX-TASK.md except Status and STATE, runner files

## Goal
Finish DAW-D13: loop detection running for real and shown, whole-sample waveform audition from the browser, and honest key analysis (or a recorded deferral). Pure parts already exist: `findLoop`, `analyseAndStoreLoop`, `storedLoop`, zone fields `loopStartSample`/`loopEndSample`.

## Manager decisions (already made)
- Loop analysis runs in main on request ("Find loop" on a selected browser row), never automatically, never for protected items unless unlocked; protected results go to the private location only (`analysisStorage`). Decoded samples of protected items stay in memory.
- The loop control in the Sampler appears only for a sample with a stored loop; it sets the zone `loopStartSample`/`loopEndSample` in one undoable edit. Zone loop fields stay off the audio wire; native loop playback is a separate task (do not touch src/main/audio*). Say so in the help page.
- Key analysis: no licence-clean algorithm is in the repo. Do not add a dependency without the DEPENDENCIES.md licence record (MIT/BSD/Apache only). If none is acceptable, add a row to planning/roadmap/DEFERRED-FEATURES.md and keep "Key: not analysed".
- Waveform audition: reuse the existing Library audio preview path (peaks worker); no new audio engine, no real-time-thread change.
- Pack indexing stays manifest-only (reviewed design in planning/reports/DAW-D13c2-design.md).

## Checkpoints (each: typecheck + focused tests, then commit `1.6.8 DAW: DAW-D13c3 cpN ... (Claude)`)
1. Main analysis channel: `library:loopFind(assetId)` decodes through the existing media path, runs `analyseAndStoreLoop`, returns the region or null; cache I/O under the private/shared rule. Done when a test with a fake decoder stores, reads back, ignores an old version, and a protected id writes only to the private store.
2. "Find loop" button and loop control in the browser/Sampler, hidden without a stored loop; apply is one undoable edit. Done when a harness check shows hidden, find, apply, undo, redo.
3. Whole-sample waveform audition from a browser row using the existing preview path. Done when a harness check shows a waveform and a play/stop that leaves no background process.
4. Key analysis decision: implement with an approved licence, or defer in DEFERRED-FEATURES.md. Done when the row or the test exists.
4b. Controls debt: SampleBrowser.tsx keeps 4 raw controls (search, tag select, favourites checkbox, tag input; allowlist entry added in DAW-D13c2). Convert them to the shared fields (keep the data-testid values the harness checks use) and lower the allowlist entry to 0. Done when `test/ui/qaUi.test.ts` passes with no SampleBrowser entry.
5. Close: help page, HANDOFF, CHECKLIST, matrix row, full `npm test` and `npm run build` once before the last commit.

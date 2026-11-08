# DAW-D13c: sample library browser, loop finder, BPM labels, drag to sampler

Agent: claude (Claude Haiku 5.5)
Result: partial
Journey status: a user can find audio Library items in the Sampler, filter them by tag or favourite, drag one onto the sampler to make a zone, and keep it after save and reopen. Pack indexing, stored loops and the protected-sample harness are not done, so the sample-library journey is not complete.

## Commits (develop)
- 637dd477: cp1 sample browser inside the Sampler editor (SampleBrowser.tsx, SamplerEditor.tsx); test/library-sample-browser.test.ts.
- a20ca62e: cp2 loop analyser, pure `findLoop` and `LOOP_ANALYSER` {id loop, version 1} in src/shared/music/sampleSlices.ts; test/sampleSlicesLoop.test.ts.
- e06d9625: cp3 `bpmLabel`, `KEY_NOT_ANALYSED`; test/sampleSlicesBpm.test.ts.
- e3929100: cp4 drag from the browser row onto the sampler (sampleDrop.ts, shared `addFromRefs` path); harness planning/app/checks/codex-sample-browser-drag.mjs.
- a961f547: cp5a help section in docs/help/music/sampler.md with docs/help/music/images/sample-library.png; docs/MAP.md regenerated.

## Decisions (Claude decision)
- No music sidebar exists, so the browser sits at the top of the Sampler editor.
- Categories are the existing Library tag groups (`groupAssets(..., 'tag')`). Tags and favourites use the existing `addTags`, `removeTags` and `setFavorite` ops. No new storage.
- BPM: the renderer's `AssetView` omits `analysis`, so no tempo reaches the rows. Rows show "BPM: not analysed" and "Key: not analysed". Nothing is guessed.
- Loop: cp2 is a pure finder only. Its result is not stored in the analysis cache, and zone fields `loopStartSample`/`loopEndSample` are not added, because `src/shared/music/model.ts` and the validation rules in `analysis.ts` are outside this task's Owns (and analysis.ts validation is a must-not-touch). The loop control is hidden, since no loop reaches the UI.
- Drag: a drop reuses the Add samples path (`addFromRefs`), so it is one `setInstrument` edit. A protected item is passed as its `mmlib:` reference, and main resolves it.
- Harness: the check had to open Music Studio through the header menu (`button[aria-label$="(switch Studio)"]`, then the Music item), because the header is in menu layout here. The Library is created after the studio opens.

## Checkpoint status
- cp1: done. `test/library-sample-browser.test.ts` 2/2 (tag and favourite round-trip through applyOp and queryAssets; categories as tag groups).
- cp2: partial. Finder done (`test/sampleSlicesLoop.test.ts` 4/4). Storage, zone fields, and UI control not done (see deferred).
- cp3: done. `test/sampleSlicesBpm.test.ts` 2/2 (null, out-of-range 19 and 401, NaN, string; valid 20, 400, 98.04 -> "98 BPM", 98.06 -> "98.1 BPM").
- cp4: done for unprotected samples. Drop test 3/3 (`sampleRefsFromIds`). Harness 9/9 (see below). Protected drag not run.
- cp5: partial. Help section and screenshot done (cp5a). Pack indexing not started: it needs a new IPC and job in `src/main/library`, which is outside Owns, and CLAUDE.md requires a senior-engineer design review before new IPC or jobs. Full `npm test` and `npm run build` were not run, because this is not the last commit of the stage (the build was run once for the harness). HANDOFF and CHECKLIST not updated, because the stage step is not complete.

## Verification (real output)
- `npm run typecheck`: `tsc --noEmit` completed with no output (clean), after cp1, cp2, cp3, cp4.
- `node --import ./test/ts-hooks.mjs --test test/library-sample-browser.test.ts`: `ℹ tests 3 / ℹ pass 3 / ℹ fail 0`.
- `node --import ./test/ts-hooks.mjs --test test/sampleSlicesLoop.test.ts test/sampleSlices.test.ts`: `ℹ tests 10 / ℹ pass 10 / ℹ fail 0`.
- `node --import ./test/ts-hooks.mjs --test test/sampleSlicesBpm.test.ts`: `ℹ tests 2 / ℹ pass 2 / ℹ fail 0`.
- `npm run build`: built (electron-vite, renderer and main), ok.
- Harness `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-sample-browser-drag.mjs`, final run:
  ```
  PASS the Sampler editor is shown for the instrument clip
  PASS the Library holds the audio sample "mm-drag-1794098134791.wav"
  PASS the sample browser lists the sample
  PASS the browser shows BPM and key as not analysed
  PASS dropping the row adds one zone 1
  PASS the zone plays a registered source (the dropped sample)
  PASS Ctrl+Z removes the zone (the drop was one undoable edit)
  PASS Ctrl+Y adds it back
  PASS save and reopen keep the zone
  9/9 passed
  ```
  Screenshot: planning/app/shots/sample-browser-sampler.png (copied to docs/help/music/images/sample-library.png). The earlier failing runs (studio not opened) are not counted.
- Not run: full `npm test` (last commit of the stage only), `npm run test:native` (no native change), `npm run health:check`, `npm run qa:ui`.

## Device and platform limits
- Checked on this Windows 11 machine only, unpackaged build, isolated data under the harness temp folder. No audio device check was needed: the drop writes project state only.
- A protected Library item was not put through the harness. The lock label and `mmlib:` drop path are in the code and the pure test, not in a run.

## Deferred (to queue/3435cb-DAW-D13c2-pack-index-loop-protected.md)
- Pack indexing (job, IPC, licence and size from the manifest). Needs a senior-engineer design review first.
- Loop storage in the analysis cache, zone fields `loopStartSample`/`loopEndSample`, the loop control, and new validation rules in `analysis.ts`.
- Waveform audition of a whole sample from the browser (not built in this task).
- Key analysis (not built; key stays "not analysed").
- Protected-sample harness check: drag, lock label, no plaintext file, no shared cache entry.
- Renderer tempo: `AssetView` does not carry analysis, so BPM only shows once a path exists.

## Follow-ups
- queue/3435cb-DAW-D13c2-pack-index-loop-protected.md (sonnet, large).

## Notes on the team process
- `planning/CODEX-TASK.md` was dirty on entry (planner edits). STATE was written to the working copy only and not committed, as DAW-D13b2 did.
- `planning/` is gitignored; the harness check and the help image were force-staged or added, following the existing tracked checks.
- Bash was refused in don't-ask mode for some compound and redirect commands; simple forms were used instead.

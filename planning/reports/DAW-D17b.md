# DAW-D17b stems — report
Agent: Claude
Result: partial (code, unit tests, help text done; native null test, protected-stems test and in-app harness evidence moved to `planning/queue/3459b-DAW-D17c-stems-evidence.md`; UI review queued as `3459b1-UIREVIEW-DAW-D17-export-dialog.md`)

## What
- `src/shared/audioRender.ts`: `planStems`, `stemSection` (solo only the stem's source tracks; sends, inserts, group buses and returns stay in the path), `audibleStemTracks`, `sanitiseStemName`, `stemFileName` (`<base> - NN <name>.<ext>`), `stemFileProblem`; `RenderRequest.stems {mode: tracks|groups, master?}` validated.
- `src/main/audioRender.ts`: `AudioRenderJobs.addBatch` (sequential jobs; cancel of any one cancels the batch and deletes finished stems; a failing stem cancels the queued ones; nothing queued if one item is refused).
- `src/main/audioPlaybackIpc.ts`: `audio:render:start` stems branch: folder from the dialog (`MM_TEST_STEMS_DIR` only with test hooks), file names only from the plan, per-stem section/instrument score/sampler sources, same plain/MMENC2 sink + encoder path as the mix.
- `RenderMixDialog.tsx`: Files selector (one mix / stems per track / per folder or group) and "Also save the full mix (Master)".
- Help page `export-wav.md` Stems section (states sample-rate conversion is not part of it); feature matrix note.

## Tests (actual output)
- `node --import ./test/ts-hooks.mjs --test test/audioEncode.test.ts`: tests 11, pass 11, fail 0 (new: stem plan names/sanitising/coverage/solo; stem batch N files, cancel leaves none, failure cancels queued, duplicate target queues nothing).
- `npm run typecheck`: clean.
- Not run: full `npm test`/build (not the last commit of the release), native null test, harness.

## Not done (in 3459b)
cp2 native null test (1 LSB), cp3 harness shots and per-format exports (manager note), cp4 protected plaintext scan; MIDI-only stem check.

## Codex decisions
Stems solo only source tracks (a group's stem solos all its children). Cancel deletes finished stems of the batch (own just-created files only).

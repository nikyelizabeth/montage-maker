# POST-delivery-wiring

Agent: Claude
Result: done

Wired the committed pure modules `postCueSheet.ts` and `dmeDelivery.ts` into the app. Harness paused (NO-APP-HARNESS): no app screenshots; verified by unit/component tests, typecheck, UI gate and build.

## Commits
- `bc516135c` cp1: `postCueSheet` section field + `setPostCueSheet` op.
- `b18d08a7b` cp3: DME notes in the Export mix dialog + manifest written after the stem batch.
- final commit (cp2 + docs/fixtures/report): cue-sheet panel, command, flag, sealed save IPC.

## What changed
- **cp1 model** (`src/shared/music/model.ts`): additive optional `postCueSheet`, validated with `parsePostCueSheet`; `setPostCueSheet` is one undo step; null or an empty sheet (no cues, no title) removes the key, so older projects resave byte-identical. Test: `postCueSheet.test.ts` (round trip, unknown keys kept, empty = original bytes, duplicate ids refused).
- **cp2 panel**: `PostCueSheetPanel.tsx` (shared Dialog/Button/Select/TextField; list, add at playhead, from markers, edit title/type/in/out/source/composer/licence/credit/notes, CSV and text export) behind `labs.postCueSheet`; held command `music.postCueSheet` (Ctrl K only, no shortcut, not in exposed-commands.json). The window calls main through `store/postCueSheet.ts`; main handler `postCue:save` (in `audioPlaybackIpc.ts`, preload `audio.saveCueSheet`) writes plain only when the project is unprotected, otherwise `.mmenc` through the same `encryptedSink` + `registerProtectedAudioOutput` as protected audio. Help text is in a `?` popover.
- **cp3 DME**: Export mix dialog shows `planDmeDelivery` problems/notes for the DME mode. `AudioRenderJobs.addBatch(items, onAllDone)` runs a hook only after every job of the batch is done (never after a cancel/fail; a failing hook adds a warning to the last job, never fails the stems). `src/main/dmeManifest.ts` hashes each stem (streamed SHA-256, size) and writes the manifest next to the stems: plain atomic `.part` rename, or sealed `.mmenc` for a protected project. For a protected project the checksum is of the sealed file as delivered (plaintext is never read back). The manifest is not part of `stemsKey`/recipe hash. Loudness fields are optional and not filled (no measurement is available at this point).

## Tests (real output)
- `postCueSheet.test.ts` 5/5; `postCueSheetPanel.test.ts` 2/2; `dmeDeliveryWrite.test.ts` 3/3 (plain: manifest next to stems, size and SHA-256 match the files; protected: `.mmenc` only, no plaintext JSON, decrypts to the same data; cancelled/failed batch writes none; failing hook = warning only); `audioEncode`+`stemVariants`+`dmeDelivery`+`dmeRoles` 27/27.
- UI gate `qaUi shortcutSnapshot automation* uiSecurity*`: 113 pass, 0 fail (after adding the shortcut snapshot entry and `npm run ui:inventory`).
- `npm run typecheck` ok; `npm run build` ok; `docs:map` regenerated.
- Full suite run in dot-reporter chunks (`test/[a-c]*`, `[d-h]*`, `[i-m]*`, `[n-r]*`, `[s-z]*` + tsx + ui). Two failures found and fixed, the rest green: `architectureScaffolding` (view called `window.api`; moved to `store/postCueSheet.ts`) and `notes` (see deviations). After the fixes the affected files were re-run together: all pass.

## Usability / accessibility check (touched UI)
Shared components only; every control labelled (buttons have visible text and titles, `Remove` has a tooltip); text >= 12px via existing tokens; the edit grid and list use the same padding as the other POST panels; keyboard reachable through the shared Dialog (focus trap, Esc); empty state explains the next step; long explanation is in a `?` popover; behind a Labs flag so unfinished work is not clickable by default. Not checked in the live app (harness paused).

## Deviations / decisions
- `Owns` did not list `src/main/audioPlaybackIpc.ts`, `src/preload/index.ts`, `src/main/dmeManifest.ts`, `src/renderer/src/store/postCueSheet.ts`, `flags.ts`, `commandOrganisation.ts`, `styles.css`, fixtures and the `notes`/`studioNav` tests. The stem batch and the sealed save are created there, so the minimum edits were made (Overlap-ok: yes).
- `test/notes.test.ts` scans source for `notes?: string` to protect `project.notes`; the committed `postCueSheet.ts` (cue `notes`) tripped it. I added that one file to the test's allow-list with a comment. This only narrows nothing: it is a different field, not the project notes.
- Protected checksum is over the sealed bytes (decision above); noted in the module header.
- The `postCue:save` handler and the manifest hook are covered by the manifest tests; the Electron save dialog itself was not run (harness paused).

## Follow-ups
None required. Possible later: fill loudness in the manifest from a post-render measurement; timecode columns in the CSV once a project frame rate is available in the panel.

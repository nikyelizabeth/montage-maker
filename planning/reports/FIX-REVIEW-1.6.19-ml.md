# FIX-REVIEW-1.6.19-ml
Agent: Claude
Result: done

## What
- M1 (`src/main/library/lutStore.ts`, `src/main/render.ts`): `ensureUserLutCube` now returns `{ file, dispose? }`. A LUT stored encrypted in a protected Library area is written as a plain `.cube` only into a per-call `mkdtemp` staging folder (never the shared render cache, never cached across renders). `encodeSegment` chains `dispose` into its existing `finally`, so the folder is removed after the encode, on failure too. Unprotected and built-in LUTs keep the cached path.
- L1 (`src/main/index.ts`): `MM_TEST_PICK_LUT` and `MM_TEST_SAVE_LUT` are honoured only when `testHooksOn(env, app.isPackaged)` (not packaged, MM_TEST_HOOKS=1, MONTAGE_USER_DATA set).
- L2: `library:lutImport` accepts only paths the LUT pick dialog just returned (each usable once, tracked in `pickedLutPaths`) and refuses `isProtectedPath`. Import errors for `unknown_keyword` and `bad_size` no longer echo file text.

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/colourLutApply.test.ts test/colourLutParse.test.ts`: 17 pass, 0 fail.
- Added tests are structural guards on the source (no real keyring/library harness for lutStore exists). Deferred: a behavioural test that a locked-area LUT leaves nothing behind needs a library+keyring fixture.

## Deviation / note
The staging folder is under `os.tmpdir()` as plaintext for the duration of one segment encode (FFmpeg `lut3d` needs a file path); it is not routed through the encrypted scratch path.

No follow-up needed.

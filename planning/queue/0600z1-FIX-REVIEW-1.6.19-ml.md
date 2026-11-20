# Task

Status: queued
Model: sonnet
Agents: claude-opus,claude
Id: FIX-REVIEW-1.6.19-ml
Release: 1.6.19
Lane: A
Size: small
Depends: REVIEW-1.6.19
Owns: src/main/library/lutStore.ts, src/main/render.ts, src/main/index.ts (colour/lut handlers only), test/colourLutApply.test.ts, planning/reports/FIX-REVIEW-1.6.19-ml.md
Must-not-touch: stable checkout/data, runner files
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/colourLutApply.test.ts test/colourLutParse.test.ts
Patent: none known

## Goal
Close the medium/low findings of planning/reports/REVIEW-1.6.19.md.

## Checkpoints
1. M1: `ensureUserLutCube` writes a decrypted LUT from a locked-protected Library area as a plain `.cube` next to the render segment (`path.dirname(seg.file)`). Write it only into the per-render staging area that is removed at render end (or skip the on-disk copy and feed FFmpeg the LUT through the same encrypted-staging path as protected media). Done when a test shows an encrypted LUT is not left behind after a render and no plaintext copy is written to the shared cache.
2. L1: `MM_TEST_PICK_LUT` and `MM_TEST_SAVE_LUT` in `src/main/index.ts` are honoured in packaged builds; gate them with `app.isPackaged` like `testPickMedia`. Done when a test or typecheck-visible guard exists.
3. L2: `library:lutImport` takes any renderer-supplied path and `Unknown .cube keyword "<token>"` echoes file text. Accept only paths returned by the LUT pick dialog (or refuse `isProtectedPath`), and keep error text free of file content. Done when covered by a test.

## Manager decisions
M1 chosen as medium (LUTs are not media, but the protected-area rule says derived data stays encrypted); fixes keep `.cube` format and the K6 UI unchanged.

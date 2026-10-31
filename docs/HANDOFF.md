# Session handoff

Updated at each stage commit. Spec: [spec/2026-10-30-editing-release-and-library.md](spec/2026-10-30-editing-release-and-library.md); checklist: [CHECKLIST.md](CHECKLIST.md).

## Where things are
- Branch `phase-a` (from `master` at `cbb0dcb`, the export-estimate work).
- Build channels: `MM_CHANNEL=stable` at build time makes the stable build; anything else is the development build.
  - Stable: data in `%APPDATA%\Montage Maker Stable`, work folder `%TEMP%\montage-maker-work-stable`, default output `Videos\Montage Maker`.
  - Development: `%APPDATA%\Montage Maker Dev`, `%TEMP%\montage-maker-work-dev`, `Videos\Montage Maker Dev`, window title "Montage Maker Dev".
  - The original `%APPDATA%\Montage Maker` folder is used by neither build.
  - `MONTAGE_USER_DATA` still overrides the data folder (tests).
- Test harness (outside the repo): `%TEMP%\mm-test` scripts; isolated data `%TEMP%\mm-big\cmp`; outputs only in `%TEMP%\mm-big\out-cmp`.

## Completed
- A0: spec saved, checklist, this handoff, channel identity.
- A1: effect scopes and stable randomization (`src/shared/montage/effects.ts`).
  - Scopes: project (`render.effects`), scene (`Scene.effects`), panel within a scene (`ScenePanel.effects`), clip (`ClipInstance.effects`). Each category (filter, clip transition, scene transition) is inherit / override / off at each level; filters can also append to what they inherit.
  - Every consumer (preview, timeline, export, audio events, cache keys) reads the resolved arrangement from `effectiveArrangement()`; clips carry their resolved `look` and transition.
  - Random and cycling rules save what they picked in `arrangement.fx.picks`, keyed by rule and by stable clip/scene ids. Saving, reopening, undo/redo and unrelated edits keep picks; only Reshuffle (project, scene, panel or selected clips) or editing the rule itself changes them.
  - Project format v4. v3 and older files migrate additively: baked clip filters and transitions become saved picks or clip overrides, so the output is unchanged.

## Verification log
- A0: typecheck clean, 93/93 tests, build succeeds. Development build launched: app name and window title "Montage Maker Dev"; the test override `MONTAGE_USER_DATA` still wins. The stable build's paths are checked in B2 (packaged).
- A1: typecheck clean, 99/99 tests (6 new in `test/effects.test.ts`: inheritance/off/append, mixed values, picks kept across save/reopen and edits, batch determinism, scoped reshuffle, transition rules, v3→v4 round trip), build succeeds.
  - Migration check on 14 plaintext v3 test projects (257 clips; encrypted files skipped): resolved filters and transitions identical to v3 for every clip.
  - Performance with 5,056 clips in 64 panels: first resolve 28–67 ms, storing picks 4–5 ms, resolve with saved picks 16–20 ms; edits that don't touch scenes or effect settings skip resolution entirely (memoized).
  - In the app (dev build, isolated data): a v2 demo project opened as v4 and previewed; switching to "Alternate filters" saved picks live; after save and restart the looks and picks were identical and the project was not marked changed.

## Unresolved issues
- Batch videos after the first derive their picks from seed + batch number (deterministic) rather than storing them.
- Scene/panel effect scopes, panel linking and Reshuffle for scenes/panels exist in the model and store; their controls arrive with the effect UI (A5). Clip Reshuffle is in the clip inspector now.

## Next steps
- A2 filters.

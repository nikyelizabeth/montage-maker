# POST-SFX report
Agent: Claude
Result: partial (model, licence/online gates, Library filter, tests done; UI + commands + ops moved to 2400a12b-POST-SFXb-ui)

## What
- New `src/shared/music/sfxSpotting.ts`: licence gate (permissive/user-owned only; unknown, commercial, GPL refused; attribution required for cc-by/mit/bsd/apache), online-search gate (default off, denied when locked or decoy), `onlineQueryFor` (protected projects send nothing from marker text, others the name only), marker->asset links with `placeSfx`/`removeSfx` returning the previous list for undo, sealed assets refused while the area is locked, `cleanSfxLinks`, `pruneSfxLinks`, `sfxCredits`.
- `src/shared/library.ts`: additive `Asset.sfx` provenance and `LibraryQuery.sfx` filter inside the existing `queryAssets` (no second index; `DEFAULT_QUERY` unchanged).
- `src/shared/montage/markers.ts`: additive optional `Marker.sfx` link id, preserved and validated by `cleanMarkers`.
- `test/sfxSpotting.test.ts`: 7 tests.

## Checks (real output)
- `node --import ./test/ts-hooks.mjs --test test/sfxSpotting.test.ts`: tests 7, pass 7, fail 0.
- `node --import ./test/ts-hooks.mjs --test test/markers.test.ts test/library.test.ts`: pass 19, fail 0 (reported block).
- `npm run typecheck`: clean.
- Not run: qaUi suite (no UI shipped in this checkpoint), full npm test/build (not the last commit of the task; follow-up carries them). Harness paused.

## Acceptance status
- Licence never invented, attribution kept on link: done (model). Online off by default / opt-in / default-deny locked+decoy / no protected text upload: done (model, not yet wired to UI).
- Placement undoable, sources never modified, additive fields: done (model); op wiring in follow-up.
- Protected sealed rules: done (model). UI/registry commands/themes/qaUi: NOT done -> POST-SFXb.
- Nothing added to exposed-commands.json.

## Deviations
- `library/service.ts` untouched: the filter lives in the shared `queryAssets` the service already calls, so no service change was needed. docs/MAP.md not regenerated (no module added to a mapped boundary beyond one new shared file; follow-up regenerates).
- Two edits first failed because a raw U+2028 got written into a regex literal; fixed with `new RegExp(...)` from ASCII.

## UI review (rule 12)
No UI touched.

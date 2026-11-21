# FIX-REVIEW-1.6.21-ml
Agent: Claude
Result: done

## What
Fixed the three REVIEW-1.6.21 findings in the FX preset store (no format/version change; refuse, never truncate).
1. `FX_PRESET_CAPS.presetBytes` (64 KB): `parseFxPreset` refuses a larger preset. `FX_PRESET_CAPS.storeBytes` (= 500 x 8192 + 64 KB, the same value as `MAX_FX_PRESET_STORE`): `addFxPreset` refuses when the resulting store JSON would exceed it. Store still loads as ok.
2. `importFxPresetFile` uses `stat` (follows links), requires `isFile()`, and measures the actual text; `parseFxPresetFile` also re-measures the text instead of trusting the reported size.
3. `extrasOf` skips `__proto__`, `constructor`, `prototype`.

Files: src/shared/montage/fxPresets.ts, src/main/fxPresets.ts, test/fxPresets.review.test.ts (new).

## Tests (real output)
`node --import ./test/ts-hooks.mjs --test test/fxPresets.test.ts test/fxPresets.review.test.ts`: tests 10, pass 10, fail 0.
`npm run typecheck`: clean.
Full npm test not run (small change, no CSS).

## Notes
- Checkpoint 2 test covers the text-over-cap/small-reported-size case at `parseFxPresetFile`; a real file with a lying stat size cannot be made in a test.
- Deviation: the store cap is checked in `addFxPreset` (add and replace), not in `parseFxPresetStore`, so existing stores never become unloadable.

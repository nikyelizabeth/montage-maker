# MC-model report
Agent: Claude
Result: done

## What
Additive multicam model on the arrangement (`Arrangement.multicam?: MulticamGroup[]`, in the primary arrangement and in each sequence's arrangement):
- Types in `src/shared/montage/model.ts`: `MulticamGroup` (stable `mc<n>` id, name, angles, `referenceAudioAngleId`, switches), `MulticamAngle` (stable `a<n>` id, `sourceId` reference, `label`, source `offset` seconds), `MulticamSwitch` (`s<n>`, `at`, `angleId`, `take`). All keep unknown fields.
- `src/shared/oplayer/multicam.ts` (new): `cleanMulticam`, `angleState` (`ready|offline|absent`, never substitutes another source), pure ops (add/remove group, add/remove angle, reference audio, offset, add/remove switch), `MULTICAM_FEATURE = 'multicam'`.
- `src/shared/montage/migrate.ts`: `multicam` in `KNOWN_FEATURES`, stamped into `requires` per arrangement, cleaned in `normalizeProject`.
- No fixed angle count: only data-hygiene caps (1024 angles / group, 256 groups); admission stays a run-time resource decision.

## Deviation
`src/shared/montage/generate.ts` (not in Owns) gets one line so `multicam` is kept when an arrangement regenerates, like markers; without it regenerate would silently drop the groups (data loss).

## Coexistence
MV CM-3 takes (cmWave2Takes) untouched and remain a separate studio assist. `timecodeSyncSettings` (machine LTC/MTC) not reused.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/multicamModel.test.ts`: tests 9, pass 9, fail 0 (1/2/9/32 angles lossless through JSON, normalizeProject round trip and undo-by-snapshot; unknown fields kept; junk/dangling repaired; absent/offline states; requires/newer-file refusal).
- `test/sequences.test.ts test/compound.test.ts test/migrateSpeedClamp.test.ts test/projectFile.test.ts`: 23 pass, 0 fail.
- `npm run typecheck`: clean. `npm run docs:map`: regenerated (3004 files).
- Full `npm test` not run here (not the last commit of the stage; MC-switch-export follows).

## Follow-ups
MC-switch-export (UI, export, preview) consumes this model. Command-registry wiring of the ops is left to that task (no UI/exposed-commands change here).

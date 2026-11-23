# VAR-core — pure + sealed linked-variation core

Agent: Claude
Release: 1.8.4 · Lane A
Result: done

## What / why
Overlay (not copy) variations on the master project, one resolver for preview and export, a shared conflict model (BRANCH-core consumes it), and additive sealed persistence inside the existing project file. No UI, no export dialog, no exposed commands.

## Touched modules (contracts read: docs/spec/linked-variations.md, planning/reports/VAR-contract.md)
- NEW `src/shared/conflicts/` (`model.ts`, README): `ConflictRecord`, `classifyThreeWay`, `hashValue`, `stableStringify`, bounded canonical list.
- NEW `src/shared/variations/` (`model.ts`, `resolve.ts`, README): kinds as data (youtube-16x9, vertical-9x16, square-1x1-teaser, lyric-video, clean-version, custom), per-item inherit/override keyed `clip:/text:/layer:<id>`, exclusions, `propagate`, explicit `resolveConflict` (keep-overlay | take-master), `remapOverrideKeys`, `resolveVariation` (fail-closed mix/export refs), `pinResolved`.
- NEW `src/main/variations.ts`: `projectWithVariations`, `saveVariations` (caller-supplied sealed atomic writer; no new store or crypto).
- `src/shared/montage/migrate.ts`: explicit `variations` copy in `normalizeProject`, `VARIATIONS_FEATURE` in `KNOWN_FEATURES`, `deriveRequires`/`withRequires` stamp. No `PROJECT_VERSION` bump, no write-on-open.
- `src/shared/types.ts`: optional `Project.variations`.
- `docs/MAP.md` regenerated.

## Acceptance
- Inherit follows master, override kept, removed inherited item drops, removed overridden item stays with a conflict, clean-version exclusions omit (exclusion beats override): tests 1–3.
- Deterministic resolve (byte-identical JSON) and effective project has `edited: true` so `needsRegenerate` is false: test 1.
- Unknown fields round-trip; old project gains no field and no stamp; version stays 4; newer build refuses save via `newerFileReason`: tests 7–8.
- Sealed: variation name/kind/feature stamp absent from the sealed envelope text, opens only with key: test 9.
- Kill/lock mid-write: dying writer and a failing real `writeAtomic` leave the file byte-identical and input unmutated; a good write reloads: test 10.
- Conflicts are explicit, undoable by keeping the previous block (pure ops), never auto-overwrite.

## Tests (real output)
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `node --import ./test/ts-hooks.mjs --test test/variations.test.ts`: tests 11, pass 11, fail 0.
- `test/conflicts.test.ts test/projectFile.test.ts test/migrateSpeedClamp.test.ts test/formatCompat.test.ts test/notes.test.ts`: tests 18, pass 18, fail 0.
- `test/montage.test.ts test/sequences.test.ts test/release163Gaps.test.ts test/gameMetadata.test.ts test/multicamModel.test.ts`: tests 40, pass 40, fail 0.
- `npm run lint:boundaries`: no new warnings from these files (pre-existing WARNs only). `npm run docs:map` regenerated the map.
- Full `npm test` / `npm run build` not run: this is not the last Lane A feature of 1.8.4 and no CSS/tokens changed (the stage's final task runs them).

## Deferred risks (for HANDOFF at stage end)
- Queued export is pinned at enqueue (`pinResolved`); later master edits do not change that job. The jobs.ts wiring belongs to VAR-export-recipes.
- Cross-panel move/split re-id clips: `remapOverrideKeys` exists but is not yet called from the edit path, so overrides could orphan until that hook lands.
- v1 = main arrangement only; per-sequence variations, music/plugin three-way and delta compression deferred.
- `saveVariations` is not yet wired to an IPC/session (no UI task yet); nothing added to `exposed-commands.json`.

## Follow-ups
None needed for this scope; VAR-UI-manager, VAR-export-recipes and BRANCH-core are already queued.

## Deviations
- Task Owns omitted `migrate.ts`/`types.ts`; edited both minimally because the manager notes and VAR-contract amend VAR-core with the explicit passthrough (Overlap-ok: yes).
- Entry git tree had many unrelated dirty planning files; not staged.

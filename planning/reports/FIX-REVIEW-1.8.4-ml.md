# FIX-REVIEW-1.8.4-ml

Agent: Claude
Result: done

## Changes
- M1: `^branch\.` added to HELD_ID (`src/shared/automation/commandMeta.ts`). exposed-commands.json untouched; snapshot test still passes.
- L2 (traced): `saveVariations` and the `*BranchFile` functions in main have no runtime callers. At runtime the renderer stores (`store/branches.ts commit`, variations store) use `store.edit`; autosave goes through the project:save IPC to `writeProjectTo` (`src/main/index.ts:802`): newer-file refusal, `rollingBackupProject`, `snapshotOnSave` (hourly + save), then ONE atomic sealed `writeProjectFile` / `writeProtectedProject`. So the guarantees (safety copy of the previous bytes, atomic write, lock/seal) DO hold at runtime, via the generic save path, with kind `save` rather than `before-operation`. No code route change was needed. Caveat: the autosave snapshot is taken at the next save, not at the moment of the branch click; the previous committed file is what gets snapshotted, so an operation never overwrites the only copy. The main-side `*BranchFile` helpers remain tested but unused (dead at runtime; left in place, not deleted).
- L2 tests (`test/branchesRuntimeSave.test.ts`, real storage in a temp userData): the runtime sequence (snapshotOnSave then writeProjectFile) keeps the pre-save branches in the snapshot and leaves no temp file; `createBranchFile` with real `defaultSafety` takes a `before-operation` snapshot then writes once.
- L1: `cleanBranches` now keeps invalid, duplicate and over-cap (16) entries verbatim in `branches.unreadable` (bounded to 64, stable across repeat load/save) instead of dropping them. Create stays bounded by the existing cap check. Deviation: no refusal message is needed because nothing is lost; additive only.

## Tests (real output)
- `npm run typecheck`: clean.
- variations/branches/branchesMerge/branchesUi/variationsUi + shortcutSnapshot + automation* + uiSecurity*: tests 139, pass 139, fail 0.
- New file alone: tests 3, pass 3, fail 0.
- Full `npm test`: tests 7234, pass 7222, fail 0, cancelled 0 (remainder skipped/todo).
- Not run: build, qa:ui (no UI change).

## Follow-ups
None required. Optional: remove the unused main-side `*BranchFile` helpers or wire them in a later task.

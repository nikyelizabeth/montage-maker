# shared/branches

Project branches (BRANCH-core, 1.8.4). A branch is a named alternative of the WHOLE project document (arrangement, audio mix, music section, variations). Spec: `docs/spec/project-branching.md`. Persistence glue: `src/main/branches.ts`.

**Public interface**
- `model.ts`: `BranchesBlock`, `Branch`, `BranchDoc`, `docOf`, `applyDoc`, `cleanBranches`, `usesBranches`, `createBranch`, `switchBranch`, `renameBranch`, `deleteBranch`, `recordMerge`, `listBranches`, `branchDoc`, `branchHistory`, `activeBranchId`, `BRANCHES_FEATURE`, `MAIN_BRANCH`.
- `diff.ts`: `unitsOf`, `diffDocs` (kinds `added` / `removed` / `changed` / `moved` for tracks, clips, texts, layers, the audio mix; music and scene structure are reported as one unit each).
- `merge.ts`: `planMerge(base, ours, theirs, { sourceIds })`, `applyMerge(ours, theirs, plan, selection)`. Per-item three-way over units with stable ids.
- `src/main/branches.ts`: `createBranchFile` / `switchBranchFile` / `renameBranchFile` / `deleteBranchFile` / `planBranchMerge` / `mergeBranchFile`, each = unlocked check, pure edit, safety copy (`defaultSafety`: rolling backup + `before-operation` snapshot via the existing storage APIs), ONE atomic write through the caller-supplied sealed writer. Results carry `undo` (the previous project).

**Allowed dependencies:** `shared/conflicts`, `shared/variations` (re-resolve after a merge), type-only `shared/montage/model` and `shared/types`. Never Electron, React, fs, clock or random (callers pass ids and `now`). `shared/montage/migrate.ts` depends on this package (explicit `branches` copy + `requires` stamp), not the reverse.

**Invariants**
- Stored in the same sealed project file as optional `Project.branches`; absent until a branch beyond `main` exists (deleting the last one removes the key again); `PROJECT_VERSION` stays 4; opening an old file never writes the field; stamps `requires: project-branches`.
- The ACTIVE branch is the live project (no stored head). Inactive branches keep a `head`; every non-root branch keeps its fork-point `base`. Heads are NOT in the snapshot folder, branch names never appear in a snapshot `.label` or file name (protected names stay inside the encrypted envelope).
- Media is by id reference: branches share `Project.media`; nothing is copied, deleted or renamed by any branch operation. Deleting a branch never touches media, sources or keys; `main` and the active branch cannot be deleted; history is never rewritten.
- Merge never auto-resolves: a unit changed on both sides is a `ConflictRecord` (shared model; its "master" side is the incoming branch, its "overlay" side the target) and is applied only with an explicit `take-theirs`. Refused (with reason, dependents cascade): a clip whose track or source is missing, a track whose scene is missing, a track that still has clips, music/instrument data, scene structure.
- After a merge, variations of the target are re-resolved with `propagate`: overrides stay and conflicts are raised per VAR-core.
- Failure: kill, lock (checked before and after the safety copy), safety failure or write failure leave the file and the input project unchanged. A branch switch reloads the document, so session undo does not span it; recovery is the before-operation snapshot + rolling backup.

**Size bound (documented):** a branch stores whole documents, roughly (1 + 2 per inactive branch) copies of arrangement + mix + music + variations (the fork-point `base` and the parked `head`); media files and the media list are not duplicated. Measured for 200 clips in one panel: one extra branch < 3.2x the project JSON (`test/branches.test.ts`). `MAX_BRANCHES` 16, `MAX_HISTORY` 100.

**Known gaps (deferred):** `sequences` other than the main arrangement are not part of a branch document; the merge does not recompute scene timing or panel `itemCount`/`length` after placing clips (the editing pipeline does that on the next edit); panel-level three-way inside the `structure` unit; deep variation-of-a-branch UX.

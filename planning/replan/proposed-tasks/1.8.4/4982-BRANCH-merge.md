# Task

Status: queued
Model: sonnet
Id: BRANCH-merge
Release: 1.8.4
Lane: A
Size: medium
Depends: BRANCH-core-store
Owns: src/shared/branches/merge.ts, src/main/branches.ts (merge apply), test/branchesMerge.test.ts
Must-not-touch: stable checkout/data, src/shared/conflicts/ model (extend only through its README interface)
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/branchesMerge.test.ts
Output: commit sha

## Goal
Selective three-way merge (base = branch point) per track, per clip and per mix setting. User picks the items to take; dependencies are pulled in or the merge is refused with a reason (a clip needs its track/source). Conflicts use the shared conflict model from 4972 (both-changed etc.). Rolling backup + before-operation snapshot first; apply is one undoable step; failure at any point leaves the project unchanged.

## Numbered checkpoints
1. Plan. Done when `planMerge(base, ours, theirs, picked)` returns applied/conflicted/refused lists, tested on fixtures including dependency refusal.
2. Apply + undo. Done when applying then undoing gives byte-identical project JSON (test) and a failure injected mid-apply rolls back (test).
3. Variations interplay. Done when merging a branch that changed master items re-resolves variations and raises conflicts per 4972 (test).
4. Commit. Done when targeted tests pass.

## Manager decisions
Never auto-resolve a conflict; merge never touches media files; no history rewriting.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: after tests pass commit on develop as "1.8.4 Variations: BRANCH-merge ... (Claude)"; update STATE before commit/stop.

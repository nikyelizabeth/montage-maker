# Task

Status: queued
Model: sonnet
Id: VAR-propagate-conflicts
Release: 1.8.4
Lane: A
Size: medium
Depends: VAR-store-encrypted
Owns: src/shared/variations/propagate.ts, src/shared/variations/conflicts.ts, src/shared/conflicts/ (new shared conflict data model, reused by branching), test/variationsPropagate.test.ts
Must-not-touch: stable checkout/data, storage internals, renderer UI
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/variationsPropagate.test.ts
Output: commit sha

## Goal
Propagation from master with preserved overrides plus the conflict model. When the master changes (trim, move, delete, replace source, text change, mix change) every variation is re-resolved; items the variation overrode are kept and, when the master also changed the same item, a conflict record is produced (kinds: both-changed, master-deleted-override-kept, source-replaced). Resolution actions: keep mine, take master, keep both (duplicate as variation-only item). Applying a resolution is one undoable step through the operation log and audited (opsAudit).

## Numbered checkpoints
1. Propagation. Done when tests cover each master change kind against inherited and overridden items, and variations never change the master.
2. Conflict model. Done when src/shared/conflicts/ defines kinds, item refs and resolution actions as plain data with README (shared with branching 4980-4982), and tests cover every kind.
3. Undo + audit. Done when one resolution = one undo step and undo restores byte-identical project JSON (test), audit entry written without file names for protected projects.
4. Commit. Done when targeted tests pass.

## Manager decisions
Never silently overwrite an override; conflict model lives in src/shared/conflicts/ so branching reuses it.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: after tests pass commit on develop as "1.8.4 Variations: VAR-propagate-conflicts ... (Claude)"; update STATE before commit/stop.

# Task

Status: queued
Model: sonnet
Id: BRANCH-core-store
Release: 1.8.4
Lane: A
Size: medium
Depends: BRANCH-design-merge-model, VAR-propagate-conflicts
Owns: src/shared/branches/ (new: model.ts, diff.ts, README.md), src/main/branches.ts (new, uses storage.ts snapshot functions), test/branches*.test.ts
Must-not-touch: stable checkout/data, crypto/keyring internals, native/
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/branches*.test.ts and existing snapshot tests (test touching storage.ts)
Output: commit sha
Security: protected projects (encryption, hidden/decoy)

## Goal
Branch create / list / switch / rename / delete and history, on the existing sealed snapshot mechanism per the approved spec; media shared by reference, never duplicated; a per-item diff (track / clip / mix setting / instrument choice) between any two branches used by A/B compare and merge. Branch data sealed like the project; switch writes a before-operation snapshot first.

## Numbered checkpoints
1. Model + diff. Done when pure tests cover diff kinds (added, removed, changed, moved) for tracks/clips/mix/instrument choice on fixtures.
2. Store. Done when create/switch/delete round-trip, a 200-clip project branch costs only the documented delta (size assertion), media files untouched, and a kill mid-switch leaves the project loadable (test).
3. Protected. Done when sealed-at-rest test passes for an encrypted project and lock mid-switch leaves the project unchanged.
4. Commit. Done when targeted tests pass, MAP/README updated.

## Manager decisions
Reuse snapshots; delete branch never deletes media or sources; "main" branch cannot be deleted.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: after tests pass commit on develop as "1.8.4 Variations: BRANCH-core-store ... (Claude)"; update STATE before commit/stop.

# STAB-health-complexity
Agent: Claude
Result: partial (2 of the ≤5 functions split; remainder deferred)

## What / why
Bounded, behaviour-preserving splits to cut health complexity debt. No feature work, no baseline edits.

1. `src/shared/audioProtocol.ts::requiredVersion` (baseline 71): the long rule chain is now `requiredVersion` -> `fieldLevelVersion` (body-carrying rules) || `requestTypeVersion` (type-level + late field-level rules) || `baseTypeVersion` (version ladder). Rule order is unchanged; helpers return 0 for "no match" (no real version is 0).
2. `src/shared/library.ts::applyOp` (baseline 91): extracted `applyCollectionEdit`, `consolidateError` + `mergeDuplicatesInto`, `moveFolderError`, `deleteFolderError`. Error strings and mutation order identical.

## Commits
- 9e015ddc2 requiredVersion split
- applyOp split (second commit of this task)

## Tests (real output)
- `npm run typecheck`: clean.
- audioProtocol*.test.ts (4 files): 27 pass, 0 fail.
- library, library-ops, library-protect, library-combine, library-prep: 46 pass, 0 fail.
- `npm run health:check`: "51 high-complexity functions (baseline 56) ... Health check OK: no new serious regression". Duplication 0.93% vs baseline 0.77% was already reported before and is not gated (check passed); not investigated.
- Full `npm test`: tests 6951, pass 6939, fail 0, skipped 12.

## Before/after complexity
Per-function scores were not re-measured individually (health:check prints counts only). The aggregate count 51 vs baseline 56 is unchanged between my two checks, so I cannot claim either function dropped below 40; baseline not edited.

## Not done / follow-up
SplitView, JobRow, renderBatch not touched (renderer/main-process code needing UI or render checks; kept out of this session). Left for a later debt task.

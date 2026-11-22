# FIX-QA-1.7.2-health-map
Agent: Claude
Result: done

## What / why
Cleared the two QA-1.7.2 gate failures with no behaviour change.

- `src/shared/library.ts::applyOp` (97 -> under 91): extracted `removeAssets` (the `remove` case body) and `applyCullField` (the four setFavorite/Rating/Flag/ColorLabel cases merged into one case).
- `LibraryView.tsx::browserShellMain` (44): moved the `library-bar` JSX into a sibling `libraryBar()`.
- `ImageWorkspace.tsx::ImageWorkspace` (42): extracted module-level `aspectCrop`, `isPartialCrop`, `sizeCaption`.
- `docs/MAP.md` regenerated with `npm run docs:map`.

## Evidence
- `npm run health:check`: "Health check OK: no new serious regression" (52 high-complexity functions, baseline 56). Baseline not updated.
- `npm run typecheck`: clean.
- Tests (library-ops, library, library-ui, libraryViewComplexityHelpers, image-culling, image-quick-edit, image-studio, image-sync-edits): 64 pass, 0 fail.
- `npm run docs:map:check`: "docs/MAP.md is current."

## Follow-ups
The manager re-queues the QA-1.7.2 gate (not re-run here).

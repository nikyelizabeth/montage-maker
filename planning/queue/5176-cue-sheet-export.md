# Task

Status: queued
Model: haiku
Id: cue-sheet-export
Release: 1.8.9
Lane: A
Size: medium
Owns: src/main/ (export job glue), src/shared/ (CSV/text formatters), src/renderer/src/components/ (export dialog entry), test/, docs/help/
Must-not-touch: stable checkout/data, runner scripts
Tests: npm run typecheck; export formatter tests; injection tests; npm test; npm run build
Depends: cue-sheet-data
Output: validated SHA(s), planning/reports/cue-sheet-export.md

## Goal
Export cue sheets (CSV + human-readable) through the existing job/save/media-access paths; preview destination and content; formula-injection escaping as in markers.ts; overwrite/cancel protection. Journey: J4.

## Checkpoints
1. Reuse markers.ts escaping + save dialog path. Done when listed.
2. Export both formats. Done when hostile cell content (`=cmd`, `@`, `+`, quotes, newlines) is escaped in tests, overwrite asks, cancel leaves no partial file, protected project exports only to a user-chosen location after warning (no temp plaintext).
3. Help page + screenshot. Done when shipped.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: cue-sheet-export ... (Claude)`.

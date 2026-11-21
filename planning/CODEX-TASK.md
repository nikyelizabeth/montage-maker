## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (FIX-QA-1.6.23-health)
Done: 1, 2, 3 (health:check OK)
Next action: none; task complete.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Overlap-ok: yes
Id: FIX-QA-1.6.23-health
Release: 1.6.23
Lane: A
Model: sonnet
Agents: claude
Size: small
Depends: QA-1.6.23
Owns: src/shared/documents/ops.ts; src/renderer/src/components/documents/DocumentsWorkspace.tsx; docs/HEALTH.md; scripts/health baseline files; planning/reports/FIX-QA-1.6.23-health.md
Must-not-touch: stable checkout/data; encryption/recording tests
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test for documents tests; npm run health:check

# Goal
`npm run health:check` fails on develop with 2 NEW serious regressions (from the DOC-chord / DOC-graph work, not capture):
- src/shared/documents/ops.ts::applyDocumentOp#1 = 139 (threshold 40)
- src/renderer/src/components/documents/DocumentsWorkspace.tsx::DocumentsWorkspace#1 = 40 (threshold 40)

# Checkpoints
1. Split applyDocumentOp into per-op handlers (dispatch table) with no behaviour change. Done when documents op tests are unchanged and green and the function is under 40.
2. Extract one hook/subcomponent from DocumentsWorkspace so it is below 40. Done when its tests are green.
3. `npm run health:check` passes. Done when it prints no FAIL line. Do not run --update to hide it.

# Manager decisions
- Refactor only, no behaviour change; do not weaken the health gate or update the baseline.

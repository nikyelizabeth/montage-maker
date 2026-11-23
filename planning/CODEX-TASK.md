# Task

Status: done
Id: QA-1.8.5b
Release: 1.8.5
Lane: A
Model: sonnet
Agents: claude
Size: small
Depends: QA-1.8.5
Owns: scripts/ui-audit/featureReport.ts; src/renderer/src/components/music/Arrangement.tsx (complexity only); planning/reports/QA-1.8.5b.md
Must-not-touch: scripts/health baseline (never run --update); stable checkout/data; queues
Tests: npm run typecheck; npm run health:check; tests covering featureReport and Arrangement (node --import ./test/ts-hooks.mjs --test ...)

# Goal
Clear the two health:check failures found by QA-1.8.5 so the 1.8.5 gate can close.

# Checkpoints
1. `commandBucket` in scripts/ui-audit/featureReport.ts (complexity 53, threshold 40): replace the branching with a lookup table or split into helpers, behaviour unchanged. Done when its tests pass and health:check no longer lists it.
2. `Arrangement` (40 -> 41): remove one branch by extracting a small helper, no behaviour or visual change; clips keep thumbnails/waveforms. Done when health:check reports no growth there.
3. Run typecheck and `npm run health:check`; it must print no FAIL. Then write the report with `Result: done`.

# Manager decisions
- Do not update the health baseline. Reduce complexity instead.
- No product or UI change; harness paused.

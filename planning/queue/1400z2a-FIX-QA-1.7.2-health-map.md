# Task

Status: queued
Id: FIX-QA-1.7.2-health-map
Release: 1.7.2
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: QA-1.7.2
Owns: src/renderer/src/components/image/ImageWorkspace.tsx; src/renderer/src/components/LibraryView.tsx; src/shared/library.ts; docs/MAP.md; planning/reports/FIX-QA-1.7.2-health-map.md
Must-not-touch: stable checkout/data; publishing; scripts/health baseline (never `--update` to hide a regression); weakening gates
Tests: npm run typecheck; npm run health:check; npm run docs:map:check; test files covering the touched modules (image-studio, library ops)
Patent: none

# Goal
Clear the two QA-1.7.2 gate failures. Behaviour must not change.

# Checkpoints
1. `npm run health:check` reports 3 new serious regressions. Split/extract helpers so each is back under its limit:
   - src/shared/library.ts::applyOp#1 complexity 91 -> 97 (was 91): extract the new image-op branch(es) into helpers so it is <= 91.
   - src/renderer/src/components/LibraryView.tsx::browserShellMain#1 = 44 (threshold 40).
   - src/renderer/src/components/image/ImageWorkspace.tsx::ImageWorkspace#1 = 42 (threshold 40).
   Done when: `npm run health:check` passes, and the library + image-studio tests still pass.
2. `npm run docs:map:check` says docs/MAP.md is stale. Run `npm run docs:map` and commit. Done when `docs:map:check` passes.
3. Re-run `npm run typecheck`, then write the report. Do not run QA again; the manager re-queues the gate.

# Manager decisions
- Do not run `health:check --update`; the regressions are real, so fix the code.
- No behaviour change, no new features.

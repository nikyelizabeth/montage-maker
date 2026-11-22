## STATE (updated 2026-11-21 by claude)
Last commit: (this commit) FIX-QA-1.7.0-health-map
Done: cp1 refactor, cp2 MAP regen, cp3 commit
Next action: none; QA-1.7.0b (1200z2) re-runs the gate.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Overlap-ok: yes
Id: FIX-QA-1.7.0-health-map
Release: 1.7.0
Lane: A
Model: sonnet
Agents: claude
Size: small
Depends: QA-1.7.0
Owns: src/shared/live/obsImport.ts; test/*obsImport*.test.ts; docs/MAP.md; scripts/health baseline only if the owner-approved rule allows; planning/reports/FIX-QA-1.7.0-health-map.md
Must-not-touch: stable checkout/data; publishing; weakening gates (do NOT run `health/check.mjs --update` to hide the regression); OBS/libobs
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test on the obsImport test file(s); npm run health:check; npm run docs:map; npm run docs:map:check
Patent: none

# Goal
Fix the two QA-1.7.0 gate failures found on 2026-11-21:
1. `npm run health:check` FAILED: NEW high-complexity function `src/shared/live/obsImport.ts::parseObsSceneCollectionJson#1` = 72 (threshold 40). Introduced by lane-b commit 333940143 (BC-obs-import).
2. `npm run docs:map:check`: docs/MAP.md is stale.

# Acceptance
- parseObsSceneCollectionJson split into small helpers (behaviour identical, existing obsImport tests still pass, no new behaviour); health:check passes with the baseline unchanged.
- `npm run docs:map` run and committed; `npm run docs:map:check` passes.
- Report quotes real output.

# Checkpoints
1. Refactor parseObsSceneCollectionJson; done when obsImport tests + typecheck + health:check pass.
2. Regenerate MAP; done when docs:map:check passes.
3. Commit; then QA-1.7.0b (1200z2) re-runs the gate.

# Manager decisions
- Refactor, never raise the health baseline.

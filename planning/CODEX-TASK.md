## STATE (updated 2026-11-20 by Claude)
Last commit: (this commit) ARCH-complexity-main-render-ts cp1-2
Done: cp1 (read); cp2 partial: mayRenderDirect (renderComplexityHelpers.ts), mixRunAudio, cleanupRenderRun, protectedRun const; renderBatch#1 75 -> 59 (describeBatch already below 40 before this task)
Next action: extract more own-body branches of renderBatch (sealing/route setup, direct-start block, versions loop in encodeAndDeliver is nested so not counted), then full npm test + build + health:check
Failing: health:check fails on 8 regressions in other files (TimelineView, ClipInspector, audio.ts, migrate.ts, segmentKey, shared cycle), none in render.ts
Files in progress (uncommitted): none after commit

# Task
Status: ready
Model: sonnet
Agents: one implementation agent; independent review at applicable risk gate
Id: ARCH-complexity-main-render-ts
Release: 1.6.11
Lane: A
Size: medium
Depends: FIX-QA-1.6.9-health-regressions
Owns: src/main/render.ts, covering tests, docs/MAP.md, planning/reports
Must-not-touch: native, docs/SECURITY.md, test/ui/baselines, unrelated runtime files
Schema-risk: no
Requested: Manager decision 2026-11-11 12:02 in FIX-QA-1.6.9-health-regressions
Tests: typecheck; covering tests; health:check; full npm test; build; docs:map:check
Deliverables: bounded extraction, tests, refreshed MAP and evidence report

## Goal
Reduce accepted complexity in src/main/render.ts::renderBatch#1 = 76; src/main/render.ts::describeBatch#1 = 74 through bounded helper extraction without changing behaviour or public contracts.

## Checkpoints
1. Read docs/MAP.md, module contracts and covering tests; identify pure or narrowly scoped extractions. Done when the report names helpers and preserved invariants.
2. Extract helpers and extend meaningful covering tests. Done when listed functions have lower complexity, no new function reaches 40, and covering tests plus typecheck pass. Do not weaken security, recovery, recording or parity tests. Obtain independent review under the applicable gate for sensitive changes.
3. Run health:check, full npm test, build and docs:map/check. Done when checks pass with actual output in the report; never increase the accepted baseline.

## Tests
npm run typecheck; targeted covering tests selected after reading contracts; npm run health:check; npm test; npm run build; npm run docs:map; npm run docs:map:check.

## Deliverables
Focused implementation, test evidence, report and refreshed MAP. Update STATE before each validated checkpoint commit; commit subjects end with agent name in brackets.

## Manager decisions
2026-11-11 12:02: accept feature growth from owner-requested work for 1.6.9; do bounded cleanup in 1.6.11, one hot file per task. No behavioural, policy or schema change authorized. Existing security and release gates remain authoritative.

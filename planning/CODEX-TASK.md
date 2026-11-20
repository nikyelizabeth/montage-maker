## STATE (updated 2026-11-20 by Claude)
Last commit: see CODEX-LOG (ARCH-complexity-main-render-ts-b cp1-3)
Done: cp1, cp2, cp3 (renderBatch#1 below 40; tests, build, map green)
Next action: none; task done.
Failing: health:check - 8 regressions in other files (none in render.ts), pre-existing
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Agents: one implementation agent; independent review at applicable risk gate
Id: ARCH-complexity-main-render-ts-b
Release: 1.6.11
Lane: A
Size: medium
Depends: ARCH-complexity-main-render-ts
Owns: src/main/render.ts, src/main/renderComplexityHelpers.ts, covering tests, docs/MAP.md, planning/reports
Must-not-touch: native, docs/SECURITY.md, test/ui/baselines, unrelated runtime files
Schema-risk: no
Requested: Follow-up of ARCH-complexity-main-render-ts (partial)
Tests: typecheck; covering tests (renderDirectPath, renderPictureStream, renderSharedCompose, sealedRouting, publicSafeMontage); health:check; full npm test; build; docs:map:check

## Goal
`src/main/render.ts::renderBatch#1` is 59 after the first pass (was 75). Bring it below 40 without behaviour change. Only branches in renderBatch's OWN body count (nested closures are scored separately), so extract own-body logic into module-level helpers.

## Checkpoints
1. Extract the sealing/route setup (scratchJ2k, sealing, warning, `route`, `ff`, `readFile`) into a helper returning `{ part, sealing, route }`. Done when sealedRouting + fc2KillDuringExport tests pass and `npm run health:metrics` shows a lower value.
2. Extract the pre-run setup (versions check, directories + markOutputDir, picture-stream flags) and the overlay/burn-in preparation block into helpers. Done when renderPictureStream + renderSharedCompose pass.
3. Repeat until renderBatch#1 < 40, then full npm test, build, docs:map:check, health:check (no new render.ts regressions). Done when outputs are in the report.

## Manager decisions
2026-11-11 12:02 (inherited): no behavioural, policy or schema change. Done in pass 1: mayRenderDirect (renderComplexityHelpers.ts), mixRunAudio, cleanupRenderRun, protectedRun const. describeBatch was already below 40 before pass 1.

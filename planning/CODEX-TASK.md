## STATE (updated 2026-11-22 by Claude)
Last commit: 29b5f3825 STAB-health-complexity-c: renderBatch stage-time and direct-probe helpers (checkpoint 1); checkpoints 2-3 in the following commit
Done: 1, 2, 3 (partial: renderBatch still >40, see planning/reports/STAB-health-complexity-c.md)
Next action: none; remaining renderBatch reduction needs a state-context design, left to the manager.
Failing: none (typecheck clean, health:check OK, npm test 6940 pass / 0 fail)
Files in progress (uncommitted): none

# Task

Status: ready
Id: STAB-health-complexity-c
Model: sonnet
Agents: claude
Release: 1.7.4
Lane: A
Size: medium
Overlap-ok: yes
Depends: none
Owns: src/main/render.ts (renderBatch direct-branch extraction only); SplitView.tsx remaining aside/strip blocks; planning/reports/STAB-health-complexity-c.md
Must-not-touch: behaviour changes; docs/automation/exposed-commands.json; stable checkout/data; weakening health gate; baseline edits that delete measurements
Tests: npm run typecheck; npm run health:check; export parity tests + test/render*.test.ts; full npm test before last commit
Patent: none

# Goal
Finish what STAB-health-complexity-b deferred: `src/main/render.ts::renderBatch` (75) and what is left of `SplitView` (still >= 40).

# Checkpoints
1. renderBatch: nested closures are counted separately by scripts/health/metrics.mjs, so moving closures out does nothing. Extract only renderBatch's OWN direct branches (the `if (stats)` timing blocks, direct-vs-prepare choice, overlay/direct re-prepare, tail after compose) into small helpers like the existing renderBatchWindow / renderBatchStartGate. Done when typecheck + render/export parity tests green; commit.
2. SplitView: extract the side-panel mode bodies for markers/ranges/within and the strip into components. Done when typecheck green and health:check shows SplitView lower; commit.
3. health:check + full npm test; report with before/after.

# Manager decisions
- No behaviour change, no baseline weakening. Run the export parity tests for renderBatch.

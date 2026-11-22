## STATE (updated 2026-11-22 by Claude)
Last commit: bd20dd40a STAB-health-complexity-b: split SplitView empty state, equal/every bodies and transport
Done: JobRow, SplitView (partial); health:check OK (56 -> 50); full npm test 6940 pass 0 fail
Next action: none here; renderBatch + rest of SplitView are in queue/1600a24-STAB-health-complexity-c.md
Failing: none
Files in progress (uncommitted): none after commit

# Task

Status: done
Id: STAB-health-complexity-b
Release: 1.7.4
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: none
Owns: bounded extract/split of up to 3 high-complexity functions from docs/benchmarks/health-baseline.json (SplitView.tsx, JobsPanel.tsx JobRow, src/main/render.ts renderBatch); planning/reports/STAB-health-complexity-b.md
Must-not-touch: behaviour changes; docs/automation/exposed-commands.json; stable checkout/data; weakening health gate; baseline edits that delete measurements
Tests: npm run typecheck; npm run health:check; targeted tests for touched modules; full npm test before last commit
Patent: none

# Goal
Continue STAB-health-complexity (done: audioProtocol.requiredVersion, library.applyOp splits; see planning/reports/STAB-health-complexity.md). Split SplitView, JobRow, renderBatch without behaviour change.

# Checkpoints
1. Split one function, typecheck + its tests. Done when green; commit.
2. Repeat for the next two. Done when green; commit each.
3. health:check + full npm test; report with before/after.

# Manager decisions
- Same rules as STAB-health-complexity (no features, no baseline weakening). renderBatch touches export: run its tests and the export parity tests.

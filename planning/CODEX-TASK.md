## STATE (updated 2026-11-22 by Claude)
Last commit: (pending) STAB-health-complexity-b: JobRow split into JobDetails/JobActions/JobControlButtons/JobOutputButtons
Done: JobRow (checkpoint 1); health:check OK (51 -> 50 high-complexity)
Next action: split renderBatch (src/main/render.ts), then SplitView; then health:check + full npm test + report
Failing: none
Files in progress (uncommitted): none after commit

# Task

Status: ready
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

# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-NODE-ui
Release: 1.8.4b
Lane: A
Size: medium
Depends: NODE-ui
Owns: planning/reports/UIREVIEW-NODE-ui.md; at most ONE fix task file 4998u1a
Must-not-touch: product code (review only), stable checkout/data
Tests: read screenshots; no new feature code
Output: report + verdict

## Goal
Independent UI review per planning/templates/UIREVIEW-TEMPLATE.md: graph readability at several sizes, wire/port clarity, layer-view sync, all 7 themes, scales, keyboard, a11y (zero critical violations). Difference table and verdict; at most one fix round.

## Numbered checkpoints
1. Review. Done when every state is looked at (images) and the table is in the report.
2. Verdict. Done when the fix task is written or "approved" recorded.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit report as "1.8.4b 3D: UIREVIEW-NODE-ui ... (Claude)"; update STATE before commit/stop.

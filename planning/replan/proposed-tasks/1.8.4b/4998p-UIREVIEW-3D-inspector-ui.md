# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-3D-inspector-ui
Release: 1.8.4b
Lane: A
Size: medium
Depends: 3D-inspector-ui
Owns: planning/reports/UIREVIEW-3D-inspector-ui.md; at most ONE fix task file 4998p1a
Must-not-touch: product code (review only), stable checkout/data
Tests: read screenshots; no new feature code
Output: report + verdict

## Goal
Independent UI review per planning/templates/UIREVIEW-TEMPLATE.md: priority tiers respected, consistency with other inspector sections, all 7 themes, scales, keyboard, a11y (zero critical violations), import report clarity. Difference table and verdict; at most one fix round (review-loop cap).

## Numbered checkpoints
1. Review. Done when every section/dialog state is looked at (images, not text only) and the table is in the report.
2. Verdict. Done when the fix task is written or "approved" recorded.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit report as "1.8.4b 3D: UIREVIEW-3D-inspector-ui ... (Claude)"; update STATE before commit/stop.

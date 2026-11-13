# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-EXPR-ui
Release: 1.8.4b
Lane: A
Size: medium
Depends: EXPR-ui
Owns: planning/reports/UIREVIEW-EXPR-ui.md; at most ONE fix task file 4998y1a
Must-not-touch: product code (review only), stable checkout/data
Tests: read screenshots; no new feature code
Output: report + verdict

## Goal
Independent UI review per planning/templates/UIREVIEW-TEMPLATE.md: error clarity, discoverability without clutter, all 7 themes, scales, keyboard, a11y (zero critical violations). Difference table and verdict; at most one fix round.

## Numbered checkpoints
1. Review. Done when every state (empty, valid, error, linked, disabled) is looked at (images) and the table is in the report.
2. Verdict. Done when the fix task is written or "approved" recorded.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit report as "1.8.4b 3D: UIREVIEW-EXPR-ui ... (Claude)"; update STATE before commit/stop.

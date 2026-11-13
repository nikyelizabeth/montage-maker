# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-3D-viewport-ui
Release: 1.8.4b
Lane: A
Size: medium
Depends: 3D-viewport-ui
Owns: planning/reports/UIREVIEW-3D-viewport-ui.md; at most ONE fix task file 4998n1a
Must-not-touch: product code (review only), stable checkout/data
Tests: read screenshots; no new feature code
Output: report + verdict

## Goal
Independent UI review per planning/templates/UIREVIEW-TEMPLATE.md: usability, organisation, consistency, all 7 themes, scales, keyboard, a11y (zero critical violations), viewport navigation clarity, fallback indicator. Difference table and verdict. High/medium differences -> ONE fix task plus one re-review; further polish -> queue-hold (review-loop cap).

## Numbered checkpoints
1. Review. Done when every screen/state is looked at (both images; text-only is not enough) and the table is in the report.
2. Verdict. Done when the fix task is written or "approved" recorded.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit report as "1.8.4b 3D: UIREVIEW-3D-viewport-ui ... (Claude)"; update STATE before commit/stop.

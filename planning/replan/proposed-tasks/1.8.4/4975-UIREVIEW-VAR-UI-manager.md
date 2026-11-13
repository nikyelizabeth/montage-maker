# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-VAR-UI-manager
Release: 1.8.4
Lane: A
Size: medium
Depends: VAR-UI-manager
Owns: planning/reports/UIREVIEW-VAR-UI-manager.md; at most ONE fix task file <prefix>1a
Must-not-touch: product code (review only), stable checkout/data
Tests: read screenshots; no new feature code
Output: report + verdict

## Goal
Independent UI review per planning/templates/UIREVIEW-TEMPLATE.md: usability, organisation, consistency, all 7 themes, scales, keyboard, a11y (zero critical violations), conflict view clarity. Difference table and verdict. High/medium differences -> ONE fix task 4975a plus one re-review; further polish -> queue-hold (review-loop cap).

## Numbered checkpoints
1. Review. Done when every screen/state is looked at (both images, text-only is not enough) and the table is in the report.
2. Verdict. Done when fix task is written or "approved" recorded.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit report as "1.8.4 Variations: UIREVIEW-VAR-UI-manager ... (Claude)"; update STATE before commit/stop.

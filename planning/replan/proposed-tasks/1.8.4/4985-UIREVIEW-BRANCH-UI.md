# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-BRANCH-UI-compare-merge
Release: 1.8.4
Lane: A
Size: medium
Depends: BRANCH-UI-compare-merge
Owns: planning/reports/UIREVIEW-BRANCH-UI-compare-merge.md; at most ONE fix task 4985a
Must-not-touch: product code (review only), stable checkout/data
Tests: read screenshots; no feature code
Output: report + verdict

## Goal
Independent review per planning/templates/UIREVIEW-TEMPLATE.md: usability of switch/compare/merge, data-loss risk wording, conflict view reuse, 7 themes, scales, keyboard, zero critical a11y. High/medium -> ONE fix task + one re-review; polish -> queue-hold.

## Numbered checkpoints
1. Review. Done when both images of each screen/state were read and the difference table is in the report.
2. Verdict. Done when fix task written or "approved" recorded.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit report as "1.8.4 Variations: UIREVIEW-BRANCH-UI ... (Claude)"; update STATE before commit/stop.

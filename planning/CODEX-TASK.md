## STATE (updated 2026-11-22 by Claude)
Last commit: d15a75c5c (this task's commit follows)
Done: checkpoints 1-3
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-QA-1.8.0-health
Release: 1.8.0
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: QA-1.8.0
Owns: src/renderer/src/components/TextPanel.tsx; src/renderer/src/components/ModelDialog.tsx; src/renderer/src/components/LibraryView.tsx; src/renderer/src/components/timelineViewPointerMove.ts; planning/reports/FIX-QA-1.8.0-health.md
Must-not-touch: scripts/health/baseline (never `health:check --update` to hide it); stable checkout/data; behaviour changes
Tests: npm run typecheck; npm run health:check; tests covering the four files; full npm test before last commit
Patent: none

# Goal
`npm run health:check` fails on develop with 4 new serious regressions (QA-1.8.0, 2026-11-22). Reduce complexity back under baseline by behaviour-preserving extraction of helpers; do not update the baseline.

# Failures (verbatim)
- Complexity grew in already-high function: src/renderer/src/components/TextPanel.tsx::TextInspector#1 61 -> 67
- Complexity grew in already-high function: src/renderer/src/components/ModelDialog.tsx::ModelDialog#1 45 -> 50
- NEW high-complexity function: src/renderer/src/components/LibraryView.tsx::Browser#1 = 42 (threshold 40)
- NEW high-complexity function: src/renderer/src/components/timelineViewPointerMove.ts::applyTimelinePointerDrag#1 = 41 (threshold 40)

# Checkpoints
1. timelineViewPointerMove.ts::applyTimelinePointerDrag below 41: extract one drag-kind branch into a helper. Done when health:check no longer lists it and the timeline pointer tests pass.
2. LibraryView Browser, TextInspector, ModelDialog: extract helpers/hooks to get back to <=40 / <= baseline. Done when `npm run health:check` prints no FAIL line.
3. Full npm test + typecheck green; commit.

# Manager decisions
- Behaviour-preserving only; no UI change, so no screenshots needed.

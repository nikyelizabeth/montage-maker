# Task

Status: proposed
Model: sonnet
Id: CE-edit-index
Release: 1.6.17
Lane: A
Size: medium
Depends: CE-disable-clip, CE-subclips-ranges
Owns: src/shared/montage (editIndex.ts new), src/renderer/src/components (EditIndexPanel.tsx new), src/shared/panelRegistry (register only), test/, docs/help
Must-not-touch: native/
Tests: npm run typecheck; test/editIndex.test.ts (new); full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Edit index: a searchable, sortable list of every edit (clip rows: scene, lane, timecode in/out, duration, source name, speed, effects badge, disabled, markers) with filter, click = jump, multi-select = select on timeline; also the list-view alternative for screen readers (UX-10). Export the list as CSV (same CSV writer as markers).

## Checkpoints
1. Pure builder from Arrangement; stable ordering; handles 2,000 clips within the UX-9 budget (measure). Done when test + timing quoted.
2. Panel registered through the shared panel registry (Ctrl K, dock, popout), virtualised rows, keyboard navigation, filter box. Done when screenshots (3 themes) and a11y check are inspected, help written.

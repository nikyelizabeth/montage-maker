## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-home-jobs-progress)
Done: CP1, CP2
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-home-jobs-progress
Release: 1.6.8
Lane: A
Size: small
Depends: UX-home-visual-density
Owns: src/renderer/src/components/HubView.tsx, Home CSS in styles.css, the App.tsx jobs prop for HubView
Must-not-touch: native/, project format, export pipeline

## Goal
HomeV2 Jobs card shows name, % and a progress bar per job. HubView currently gets only `{status,title}`; no uniform percent exists across ConvertJob/RenderJob/SplitJob (src/shared/jobs.ts).

## Checkpoints
1. Add a pure helper `jobPercent(job): number | null` (tests per job type, null = unknown) in src/shared. Done when its unit test passes.
2. Pass title + percent to HubView; render name, %, bar (token colours) for running jobs; unknown percent shows status only, never a fake number. Done when ux-home-fidelity-shot with a seeded job shows the row, typecheck ok.

## Manager decisions
- Never show invented percentages; null percent = no bar.

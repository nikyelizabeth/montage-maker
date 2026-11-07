## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (settings search)
Done: cp2 (Settings search + sections)
Next action: none here; remaining work is queue/3435h4a-UX-studio-organization-pass-b.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-studio-organization-pass
Release: 1.6.8
Lane: A
Size: large
Depends: UX-app-wide-design-standard
Owns: src/renderer (Live, Capture, Image, Documents, Player, Browser, Convert, Jobs, Settings UI), test/
Must-not-touch: native/ audio callback code, export pipeline behaviour

## Goal
Owner directive 2026-11-07 (sections 2, 4, 7). Organize every remaining studio's controls with the shared components and registries. Music and Video are handled by 3435f/3435g/3435g2; this covers the rest.

## Checkpoints
1. For each of Live, Capture, Image, Documents, Player, Browser, Convert, Jobs, Settings: apply the UI-AUDIT.md organization findings: group by workflow, primary/secondary/advanced hierarchy, context-sensitive toolbar, inspector with basic/advanced, consistent placement of shared actions (import, export, undo/redo, search, settings).
2. Settings: one searchable settings window with consistent sections; every setting reachable from search.
3. Efficiency: for each studio pick its 5 most common jobs; measure clicks before/after (target fewer or equal, never more).
4. No feature removed: reachability test from 3435f3 passes; shortcuts unchanged.
5. Harness screenshots per studio at 1366x768, 1920x1080, 2560x1440 and 150% scaling, Mirage + Light themes.
6. Report planning/reports/UX-studio-organization-pass.md; Status: done.

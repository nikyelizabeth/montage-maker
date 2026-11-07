## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (UX-audit-and-feature-inventory)
Done: cp1 cp2 cp3 cp4 cp5
Next action: none, task done; priorities are in planning/reports/UX-audit-and-feature-inventory.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-audit-and-feature-inventory
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: planning/reports, scripts/ui-audit, test/
Must-not-touch: native/ audio callback code, export pipeline behaviour

## Goal
Owner directive 2026-11-07 05:05 PT (planning/roadmap/DIRECTIVE-2026-11-07-ui-ux-excellence.md, section 8: audit first). Produce the baseline every later design task measures against. No visual changes in this task.

## Checkpoints
1. Feature inventory: walk every studio/workspace/page (Home, Login, Video, Music, Combined, Live, Capture, Image, Documents, Player, Browser, Convert, Jobs, Settings, dialogs, detached windows) and list every user-facing command/control: where it is, how it is reached (menu, toolbar, context menu, shortcut, Ctrl K), its shortcut. Generate as much as possible from code (menus, shortcut maps, IPC commands); write planning/reports/UI-FEATURE-INVENTORY.md + machine-readable test/fixtures/ui-feature-inventory.json. Done when: inventory covers every menu item and registered shortcut found in code (script prints any missing).
2. Component audit: list every distinct button/slider/toggle/dropdown/tab/panel/dialog implementation, duplicated styles, raw colours/sizes outside tokens, missing interaction states, inconsistent behaviour between studios. Rank by impact. Done when: planning/reports/UI-AUDIT.md with counts and file references.
3. Organization audit: per studio, list cluttered toolbars, deep menus (>2 levels), hidden/undiscoverable features, primary actions not where expected; propose regrouping (no removal).
4. Responsive/multi-monitor audit: screenshots at the responsive table sizes and 125/150% scaling via the harness; list clipped/tiny/inaccessible controls; pop-out and docking paths list.
5. Report planning/reports/UX-audit-and-feature-inventory.md summarizing priorities for 3435f2/f3/g*/h*; Status: done.

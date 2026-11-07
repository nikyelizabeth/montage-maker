## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (UX-studio-organization-pass-e)
Done: cp1, cp2, cp3, cp4, cp5
Next action: none; report at planning/reports/UX-studio-organization-pass-e.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-studio-organization-pass-e
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-studio-organization-pass-d
Owns: planning/app/checks/, docs/help/, planning/reports/, test/
Must-not-touch: native/ audio callback code, export pipeline behaviour, src/renderer layout (unless a measured defect needs a bounded fix)

## Goal
Finish pass-d checkpoints 2 and 3 (pass-d cp1 Jobs header grouping is committed, 5c1e425e; cp4 inventory ran clean).

## Manager decisions (already made)
- Jobs header is grouped with plain `.jobs-toolbar-group` wrappers (primary: title, pop-out, Details; secondary: Performance + budget; advanced: background controls + hint). Do not redo.
- Live/Capture/Image/Documents studios are not built: do not stub them.

## Checkpoints
1. Efficiency: five most common jobs per surface (Convert, Jobs, Player, Browser): clicks before (v1.6.7 behaviour from git history) and after. Done when a table is in planning/reports/UX-studio-organization-pass-e.md.
2. Harness screenshots via `planning/hw.ps1 check planning/app/checks/<x>.mjs` of Settings (search hit and no hit), Convert, Jobs, Player, Browser at 1366x768, 1920x1080, 2560x1440 and 150% scale, Mirage + Light. Done when the shots exist and the Jobs header does not overflow at 1366x768.
3. Copy 1-2 per area with `npm run help:shot`; add a Settings search line to the help page. Done when the help page references real images.
4. Verify Convert checkbox label height >= 20 px in the app (measured, quote the number).
5. `npm run ui:inventory`, report, Status: done.


Manager note 2026-11-07 11:06 PT: this is the LAST studio-organization slice (cap reached). Finish what you can in this slice, run the reachability test, commit, and list any studio still not organized in the report and in queue/3435h5-UX-ui-qa-gate.md under "Hand-off from studio organization". Do not create another 3435h4x follow-up.

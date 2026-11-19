# UIREVIEW-CE-slowmo-conform

Agent: Claude
Verdict: **FAIL** (2 high, 3 medium, 1 low)
Result: done

Reviewed independently: Read all three shots (Mirage, Light, High contrast at 1366x768), `docs/help/video/slow-motion-conform.md` and the lane-b source (`git show lane-b:...`; the feature is not yet on develop, so `src/` here has no conform code). No concept board exists for this feature.

## Findings
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Shots as evidence | Shot shows **Conform to project rate** / **Use real-time speed** | All three shots show only the preset row and "Custom speed 0.2"; the Frame-rate conform row is below the clipped inspector fold | Evidence does not show the feature under review; "hasConformBtn: true" is DOM-only, not visible at 1366x768 | high |
| 2 | Timeline **Conform ...x** badge | Badge visible on the conformed clip | No badge on clip1 in any shot (the selected clip shows no label); badge code not found in `TimelineView.tsx` on lane-b | Cannot confirm the badge exists or is legible; help promises it | high |
| 3 | Speed preset row at 1366x768 | All presets visible/reachable | `1.5x` is cut off and a horizontal scrollbar appears in the inspector (all themes) | Presets clipped; conform row hidden further down, needs scrolling to discover | medium |
| 4 | Ctrl K / command registry | Conform and Real-time speed registered in `src/shared/commands.ts` | No "conform" entry in commands.ts on lane-b | Rule violation (one command = one registry implementation, searchable) | medium |
| 5 | Priority tier | Secondary: contextual, near speed controls | Placed as extra row at the end of Speed group, below Custom speed and ripple option | Primary action for high-fps users is the least visible one; offer conform prominently (or at the top) when source fps > project fps | medium |
| 6 | Label "Use real-time speed" | Plain, matches what it does | Resets to 1x and clears conform; it is also enabled-looking only when conformed | "Real-time" is ambiguous next to the 1x preset (duplicate of the 1x button semantically); prefer "Undo conform (1x)" | low |

Standing rules: menu row present; tokens/themes fine in all three shots (Light and HC readable, focus ring on selected tab visible); no keyboard walk evidence for the new buttons (group has `role=group` + aria-label, good).
Not in scope of the shots: help image `docs/help/video/images/ce-slowmo-conform-mirage.png` is absent on develop (it is a lane-b file); re-check after merge.

## Follow-up
One fix task queued: `planning/queue-b/0400b051a-FIX-CE-slowmo-conform-review.md`, followed by a new review `0400b051b-UIREVIEW-...` once it lands.

# UIREVIEW-PARITY-DAW-edit-modes

Agent: Claude
Result: done
Verdict: **PASS** (no high/medium differences; 3 low notes)

Scope: Music arrangement toolbar Edit modes (Grid / Slip / Shuffle / Spot) and Spot dialog. No mockup board exists; judged against the shared design system, `docs/help/music/edit-modes.md` and `planning/reports/PARITY-DAW-edit-modes.md`.

Method: code inspection of `ArrangementUiParts.tsx` (toolbar), `ArrangementSpotDialog.tsx`, `Arrangement.tsx` (command wiring), `src/shared/commands.ts` (registry), `ui/Button.tsx`, `ui/Dialog.tsx`. I did NOT re-run the harness or take new screenshots (no UI behaviour in doubt that the builder's harness PASS lines, quoted in the builder report, did not already cover). Limitation: small-window layout and every-theme rendering were not visually re-checked here.

## Difference table
| Element | Expected | App | Difference | Severity |
| --- | --- | --- | --- | --- |
| Mode toolbar | One visible 4-way selector, shared `Button`, selected state | `Edit` label + 4 `Button kind=ghost selected` | none | ok |
| Toolbar ARIA | `radiogroup` children are radios, or a plain `group` of toggles | `role="radiogroup"` wrapping buttons that expose `aria-pressed` (Button sets it); no arrow-key roving | semantics mismatch; screen readers announce a radio group of toggle buttons. Still operable by Tab/Space/Enter | low |
| Duplicate controls | One command = one registry implementation | toolbar, Ctrl K (`music.editModeGrid/Slip/Shuffle/Spot`) and `music.spotClip` all call the same `setEditMode`/`setSpotClipId` | none (multiple access points, one implementation) | ok |
| Priority tier | Primary only if used constantly | modes always visible (Primary); Snap stays in More (Secondary) | acceptable for a mode switch | ok |
| Labels/tooltips | Short labels, tooltip explains | labels Grid/Slip/Shuffle/Spot, tooltip = `EDIT_MODE_HINTS`; registry descriptions match help table | none | ok |
| Edit-mode hint text | No explanation paragraphs in the working UI | current mode hint appended to the long `arr-hint` line inside the More popover only | popover only, not in the main toolbar; pre-existing pattern | low |
| Spot dialog | Shared `Dialog` size S, `TextField`, Cancel + primary | as expected; autoFocus, Enter applies via `Dialog` default action, parse error shown on the field, one undo step | an explanatory paragraph sits above the field (`arr-hint`); the error text already lists the formats | low |
| Spot with no selection | clear feedback | `music.spotClip` sets note "Select one audio clip to spot." | none | ok |
| Ctrl K | all actions searchable | five commands registered with scope/needs (`music`, studio music+combined, `project-writable` for Spot) | none | ok |
| Session-only state | documented | help states it is view state, not saved in project | none | ok |

## Notes for later (not queued)
- Low: change the wrapper to `role="group"` (matches `aria-pressed`) or make the children true radios with arrow keys.
- Low: shorten or drop the Spot dialog hint paragraph (rule: help stays behind "?" / tooltip).
- Not verified here: toolbar wrap at the smallest window size and all themes (All-themes gate). The qa:ui nightly matrix covers this at release QA.

No high/medium findings, so no fix task and no follow-up review were queued (review-loop cap respected).

## Manager: delete
none

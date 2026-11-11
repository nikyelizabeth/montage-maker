# UIREVIEW-UX-home-card-menu-password-and-rename

Agent: Claude
Verdict: **FAIL** (2 medium differences; fix task queued)
Result: done

Reviewed independently: Read both app shots (`planning/app/shots/home-card-menu/home-card-menu-unprotected.png`, `-protected.png`) and the builder report. No concept board exists; judged against owner wording and existing Home card / ProjectProtection patterns. Code, tests and baselines not touched. I did not re-run the harness (the shots exist).

## Checks against standing rules
- Menu row (File Edit View Media AI Tools Window Help) present: OK.
- Private Browsing wording: N/A. Honest UI: labels match actions (Rename…, Remove password…, Lock now). Password actions use the existing recovery-key dialog (the protected shot shows it), so no new path.
- Locked-card black rule: not visible in either shot (cards are unlocked). Not judged from images; covered by builder's 12/12 harness.

## Difference table
| Element | Expected | App | Difference | Severity |
|---|---|---|---|---|
| Menu item tooltip ("Rename the project file (Enter saves, Esc cancels)") | Tooltip does not cover other menu rows; the new items stay readable | Tooltip is drawn over the menu rows below the hovered item. Unprotected shot: it covers the row between Rename… and Reveal in folder, which should be "Add password…". Protected shot: it covers "Change password…" and clips "Remove password…". | The main new actions are hidden while Rename is hovered or keyboard-focused; discoverability fails in the evidence shots. A hover tooltip also repeats the label plus a keyboard hint that does not apply to a menu row. | medium |
| Menu stacking vs. the recovery-key modal (protected shot) | The menu closes when an item launches a dialog; the modal sits above everything | Menu is still open and drawn above the dimmed modal backdrop while "Save the recovery key" is shown. | Stale menu left open after the action fired. The Rename row also still shows the highlight. It reads as a layering bug and leaves a stale menu if the dialog is dismissed. | medium |
| Menu content, unprotected card | Add password… / Rename… / Reveal / Remove from Home | Add password… is not visible in the shot (covered); Rename… is first, Reveal in folder and Remove from Home follow | Cannot confirm Add password… from the evidence; recapture after the tooltip fix. | low (evidence gap) |
| Menu content, protected card | Change password… / Remove password… / Lock now / Rename… with a separator | Rename…, Remove password…, Lock now, separator, Reveal, Remove from Home visible; Change password… hidden by the tooltip | Order is Rename… above the password items, so Rename is primary. A reasonable tier (Rename is the most common action). | none |
| "Protected" badge on card | Badge on unlocked protected card | "Protected" badge visible at the card's lower edge, partly overlapped by the menu | Fine. | none |
| Duplicate controls | None | None; the ⋯ button and right-click open the same menu | OK. | none |

## Verdict
FAIL. Two medium issues: (1) the tooltip hides other menu items, including the new password actions; (2) the menu stays open over the modal after launching a password dialog. A fix task is queued: `planning/queue-b/3481a10b1a-FIX-UX-home-card-menu-password-and-rename-review.md`, followed by a new review `3481a10b1b-UIREVIEW-UX-home-card-menu-password-and-rename.md` (named in the fix task; the builder of the fix should queue it).

Per the review-loop cap (CURRENT-RULES): this is the one allowed review and one fix round; remaining differences go to queue-hold for visual polish v5.

Follow-ups: fix task above.

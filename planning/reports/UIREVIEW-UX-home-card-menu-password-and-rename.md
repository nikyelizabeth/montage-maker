# UIREVIEW-UX-home-card-menu-password-and-rename
Agent: claude-opus (independent reviewer, did not build this)
Result: done (review written; verdict FAIL; one fix task queued; last review round per the review-loop cap, so there is no further UIREVIEW)

## Verdict: FAIL (2 medium product/evidence findings, 1 medium evidence gap)
The two fixes from the previous round hold: menu rows have no tooltip, and the menu closes when Add password… opens its dialog. Rows match the protect state. But the Add password dialog has the same kind of problem (a tooltip covering the field below it). The protected-state shot is also not valid evidence: the recovery-key dialog is still open under the menu. And there are no Light, High contrast or 1366x768 shots.

## Evidence read (all Read as images by me)
- `planning/app/shots/home-card-menu/home-card-menu-unprotected.png` (1440x900, Mirage)
- `planning/app/shots/home-card-menu/home-card-menu-add-password-dialog.png` (1440x900, Mirage)
- `planning/app/shots/home-card-menu/home-card-menu-protected.png` (1440x900, Mirage)
- Check source `planning/app/checks/ux-home-card-menu-password.mjs` lines 80-113 (dismiss + protected menu steps). Builder report: 14/14 pass. I did not re-run it (shots present).

## Difference table
| # | Element | Expectation | App (shot) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Menu row tooltips | No hover tip covers rows below | unprotected: Rename… highlighted, no tooltip | none | pass |
| 2 | Menu closes when a dialog opens | Menu gone once Add password… dialog is up | add-password-dialog: no menu, only the dialog | none | pass |
| 3 | Unprotected rows | Rename…, Add password… / Reveal in folder, Remove from Home; no Lock now | exactly these, separator before Reveal | none | pass |
| 4 | Protected rows | Rename…, Change password…, Remove password…, Lock now / Reveal in folder, Remove from Home; no Add password… | exactly these, separator before Reveal | none (labels) | pass |
| 5 | Add password dialog, Password field hint | Hint never hides another control | Native `title` tip "At least 8 characters. Opens this project only" (`ProjectProtection.tsx:242`) is drawn over the "The same password again" input; the confirm field is hidden while the tip shows | Same class of bug as the row tooltip that was just fixed: a tooltip covers the control below | **medium** |
| 6 | Protected-state shot validity | Recovery-key dialog dismissed, then menu opened on a plain Home | "Save the recovery key for this project" dialog still open (dimmed backdrop), card menu drawn on top of it, undimmed | The check's dismiss step clicks the first button matching `/I've saved it\|Done\|Close/i` in DOM order and never checks that the dialog closed; the menu was then opened with a script `.click()` through the modal. The shot does not show the real protected state. It also shows the popup layer stacking above the modal backdrop | **medium** (evidence); stacking: low unless a real pointer/keyboard path can open the menu behind a modal |
| 7 | Themes / size | Mirage, Light, High contrast; 1366x768 (task + all-themes gate) | Only Mirage 1440x900 | Missing Light, High contrast and 1366x768 shots for menu + dialog | **medium** (evidence gap) |
| 8 | Card badges in dialog shot | Badges do not overlap | "⚠ 1 gap in coverage" pill sits over a blue pill at the card's bottom-left | Badge overlap on the Home card (outside this task's change) | low |
| 9 | Menu row (File…Help) | Present on Home | Present in all three shots | none | pass |
| 10 | Hidden profiles | Never shown | Only "Tester" visible; no profile lists in these screens | none | pass |

## UX table
| Area | Observation | Verdict |
|---|---|---|
| Priority tier | Card actions are Secondary (behind "⋯"), Open is Primary on the card. Correct. | ok |
| Labels | Dialog-launching items end with "…", direct actions (Lock now, Reveal in folder, Remove from Home) do not. Consistent. | ok |
| Grouping | Edit/protect group, separator, file/home group. Lock now sits with the password items. | ok |
| Focus/keyboard | First row highlighted on open (focus on first item). Shots don't show arrow/Escape, and the check doesn't test them. | unverified (low) |
| Placement | Menu opens down-left from "⋯" and stays fully inside the window. It covers the card title while open, which is acceptable for a transient menu. | ok |
| Honest UI | "Lock now" only when protected. "Remove from Home" (not "Delete") makes clear the file is kept. | ok |
| Add password dialog text | Two long explanation paragraphs in the dialog. Owner rule "help text stays out of the way" prefers "?" popovers, but these are security disclosures about what gets encrypted. Keep them; at most a later polish item. | low (no change) |
| Recovery key dialog | Clear, single primary "I've saved it", Copy / Save to file. | ok |

## Fix task queued
`planning/queue/3481a10b1b1a-FIX-UX-home-card-menu-password-final.md` (Opus, Lane A, small): findings 5, 6, 7 (+ verify 6's stacking with a real click). No further UIREVIEW is queued (review-loop cap: this was the last round). Anything the fix leaves open goes to queue-hold for visual polish v5.

## Not done
- Did not re-run the harness (all three shots existed). No product code changed (task rule).
- Manager: delete nothing.

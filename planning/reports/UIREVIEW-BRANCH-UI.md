# UIREVIEW-BRANCH-UI (1.8.4)

Agent: claude-opus
Result: done
Verdict: **FAIL** (1 high, 6 medium) -> one fix task `planning/queue/2100a141a-FIX-BRANCH-UI-review.md` (review-loop cap: this is the only fix round).

Board-less screen. Judged against docs/spec/ux-guidelines.md, the Variations dialog (same family), the owner UX philosophy addendum and planning/CURRENT-RULES.md standing rules. I did not build this screen.

## Evidence read (every image Read by me)
- `planning/app/shots/branch-manager-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png` (7 themes)
- `planning/app/shots/branch-merge-mirage-1366x768.png`
- `planning/app/shots/branch-ui-1366x768.json` (8/8 PASS from the builder's run)
- Code read for behaviour the shots do not show: `src/renderer/src/components/BranchesDialog.tsx` (create/delete/history/compare/merge/list modes), `BranchesHost.tsx` (`BranchSwitcher`), `HeaderStudioBars.tsx:308-309`, `src/shared/menuModel.ts:39`, `src/shared/commands.ts:145-152`.
- No new harness shot taken: a merge list with real changes needs a new check script that edits a branch (no edit hook in the app); `planning/app/checks/` is outside this task's Owns, so it is a fix-task item (D7).

## Standing owner rules
| rule | result |
| --- | --- |
| Menu row File Edit View Media AI Tools Window Help on screen | ok, all 8 shots |
| One page selector, left of the studio bar | ok: branch switcher is a project-state chip next to the title, not a page selector; studio pill stays left |
| Help text behind "?" | ok in principle (InfoTip in head) but see D3: the merge InfoTip opens by itself and covers content |
| Taskbar-safe | ok: dialogs centred, inside the work area at 1366x768 |
| All themes | manager dialog readable in all 7 (studio/hardware differ from mirage only in surface tokens, as defined in styles.css:92-106, so near-identical shots are expected). Merge/compare/history/delete/create/switcher have NO shots in any theme except merge in mirage (D7) |
| Shared components / tokens | ok: Dialog, ListRow, Badge, TextField, Button, Checkbox, Notice, Menu, InfoTip; no raw colours seen |
| Conflict view shared with Variations | wording yes (`CONFLICT_TEXT` import); Keep mine/Take theirs are a separate button pair (Variations uses a single "Keep mine" button) - acceptable, not a forked conflict UI |
| Main undeletable / media never deleted | ok in code (`canDelete`), Delete disabled for main and for the viewed branch; delete confirm text says media stays |
| Feature not done without help page + tutorial (HD-1/2) | **missing**: no docs/help page mentions project branches (only an unrelated "redo branch" line in video/undo-history.md) |

## Difference table (element | expected | app | severity)
| id | element | expected | app | severity |
| --- | --- | --- | --- | --- |
| D1 | Help page | docs/help page for Branches with real harness screenshots + short tutorial (owner rule HD-1/2) | none; builder deferred it to lane B, no task exists | **high** |
| D2 | Merge/compare branch picker (`branch-pick`) | a selection control (segmented/toggle with `aria-pressed`) visibly different from actions | selected branch is a filled `kind="primary"` Button ("Alt cut", pink) - same look as the dialog's primary action (Close / Merge selected); no aria-pressed | medium |
| D3 | Merge dialog InfoTip | closed on open; help out of the way | the "Merging" popover is open when the dialog opens (focus lands on the InfoTip) and covers the line "Changes in Alt cut ... to bring into main" (text clipped at "bring into r") | medium |
| D4 | Keep mine / Take theirs | toggle state readable by keyboard/screen reader | state only via `kind="primary"`, no `aria-pressed`; same look-alike issue as D2 | medium |
| D5 | Compare dialog | InfoTip about comparing; the "show either one in the preview" promised by `branch.compare` description | InfoTip topic and text are "Merging" in Compare too; Compare offers only Back and Merge... - no "Show this branch" action, so the command description claims something the dialog does not do (honest UI) | medium |
| D6 | Branches list "Name" field | field clearly tied to renaming the selected branch | unlabelled-purpose "Name" field above five equal-weight buttons; reads like a "new branch name" field next to "New branch..." | medium |
| D7 | Evidence | shots of switcher menu, create, delete confirm, history, compare, merge with changes + conflict, File > Branches menu, in all 7 themes | only manager (7 themes) + empty merge (mirage) | medium |
| D8 | Merge dialog size | L dialog sized for a change list | L class but the empty state leaves a 560px-ish box; fine for empty, unknown for a long list (no shot) | low |
| D9 | Delete disabled reason | reason visible for every disabled case | `title` only for main; viewed branch gets no reason (disabled buttons often show no tooltip) | low |

## Usability findings (UX philosophy)
| id | finding | tier / rule | severity |
| --- | --- | --- | --- |
| U1 | File > Branches submenu lists 8 entries; Rename, Delete, Compare, Merge, Resolve conflicts all open the same Branches host. "Delete branch..." from the menu does not delete or even pick a branch - it opens the list. Look-alike entries with the same behaviour clutter File. | duplicate access points / rare actions too prominent | medium (fix together with D5: keep Branches..., New branch..., Next branch, Compare..., Merge... in the submenu; Rename/Delete/Resolve stay in Ctrl K and the dialog) |
| U2 | Studio-bar switcher shows only "main ▾" next to the project title; the word "branch" appears only in the hover title. A user can read "main" as part of the title. | label clarity | low (e.g. branch icon or "Branch: main" short label) |
| U3 | Five secondary buttons in one row (Show this branch, Rename, Delete..., Compare..., Merge...) at equal weight; Delete is not visually separated from safe actions. | priority tiers | low |
| U4 | Primary footer button is Close while New branch... is secondary - fine (same as Variations). | - | none |
| U5 | Keyboard: list rows are ListRow (focusable), Escape closes; not harness-checked. | keyboard/focus | low (cover in D7 shots/check) |

## MISSING items with builder reason (not failures)
- Side-by-side A/B playback: no contract exists; Compare is a change list. Accepted, but D5 asks the command text to match.
- Music/instrument and scene-timing merge refused by BRANCH-core with a reason in the list: accepted.

## Follow-ups
- `planning/queue/2100a141a-FIX-BRANCH-UI-review.md` (D1-D7, U1). It must queue the re-review `2100a141b-UIREVIEW-BRANCH-UI-fix.md` (review-loop cap: last round; leftovers go to queue-hold).
- Low items D8, D9, U2, U3, U5 are listed in the fix task as optional; if not done they go to queue-hold (visual polish).
- Note for manager: `planning/queue-hold/2100b21-UIREVIEW-BRANCH-UI-waiting.md` is a duplicate of this review; this report answers it. Manager: delete it.

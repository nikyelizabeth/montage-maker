## STATE (updated 2026-11-08 by claude)
Last commit: (this commit) FIX dialog order and About text
Done: checkpoints 1-3
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: FIX-dialog-order-and-about-text
Release: 1.6.8
Lane: A
Size: small
Depends: FIX-shared-dialog-fidelity-evidence2
Owns: src/renderer/src/components/UnsavedDialog.tsx (or wherever "Save changes to <name>?" lives), the About and updates dialog component, src/renderer/src/ui/Dialog.tsx footer ordering only, tests for these
Must-not-touch: focus-trap/Escape/Tab logic in Dialog.tsx, danger-dialog non-dismissible rule, update/download/checksum logic, src/main

# Goal
Manager compared planning/reports/fidelity/dialogs-discard-mirage.png and dialogs-about-mirage.png with DialogsV1.png (09:31 PT). The shared pattern (accent top line, icon badge + title, Ã—, footer strip) now matches. Remaining gaps:

1. Button order: DialogsV1 puts the PRIMARY action right-most (Cancel Â· Keep editing Â· Discard; Cancel Â· Create; Cancel Â· Install). The "Save changes to â€¦?" dialog shows Save Â· Don't save Â· Cancel (primary left-most). Make it Cancel Â· Don't save Â· Save with Save right-most. Check every Dialog footer caller (Grep `<Dialog` / footer props) and make the primary right-most everywhere; if the order is set by the shared footer, fix it there once.
2. Initial focus: the board text says "focus starts on the safest button". Ensure the unsaved-changes dialog opens with focus on Cancel (not Save), and danger dialogs on Cancel. Keep the existing a11y tests passing; add one for this.
3. About and updates: two long explanation paragraphs (code-signing note and the "Checks read the public release pageâ€¦" paragraph) sit inline. Owner rule: help text stays out of the way. Move both behind the dialog's details slot or a "?" popover ("How updates are checked"), keeping the text unchanged and reachable by keyboard and screen reader. Version/Build/Channel/Last check rows, the buttons, the auto-check checkbox and the Licences disclosure stay visible.

Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole.

## Checkpoints
1. Changes 1-3 with tests. `npm run typecheck`, targeted tests.
2. Re-run `node planning/app/checks/ux-dialog-fidelity-shots.mjs` (foreground) and re-compose the 9 side-by-sides with `npm run fidelity:compose` (same names). `git add -f` them.
3. `npm test`, `npm run build`; commit; report planning/reports/FIX-dialog-order-and-about-text.md.

Done when the three gaps are closed with new side-by-sides committed.

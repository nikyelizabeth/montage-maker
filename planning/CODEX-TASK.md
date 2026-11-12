## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) FIX-UX-in-app-help-review cp1-4
Done: 1, 2, 3, 4
Next action: none; task done, review 3554c1b-UIREVIEW-UX-in-app-help1a is queued.
Failing: none
Files in progress (uncommitted): none of this task's (pre-existing dirty files listed in the report are not mine)

# Task

Status: done
Output: see git log (FIX-UX-in-app-help-review commit)
Model: opus
Agents: claude-opus
Id: FIX-UX-in-app-help-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-UX-in-app-help
Owns: src/renderer/src/help, src/renderer/src/styles.css (help rules only), planning/reports
Must-not-touch: native/, scripts/, baselines

## Goal
Fix the medium differences from planning/reports/UIREVIEW-UX-in-app-help.md. Board: planning/designs/concept/NotifyHelpV1.png, NotifyHelpV2.png.

## Checkpoints
1. Search field shown on every Help tab (For this screen, Guides, Shortcuts) under the tabs, as on the board. Done when: shot of For this screen shows the field; typing filters/jumps to results.
2. Show-me callout: one short sentence per step, Back/Next only, close via Esc or one X; remove the duplicate Next tooltip; tighten long step texts. Done when: re-shoot of the show-me step shows a compact callout.
3. Low items if cheap: footer "Works offline - guides ship with the app", boxed keycaps in SHORTCUTS HERE.
4. Re-shoot (also one studio screen, e.g. Music Arrange, and 1366x768), Read both images against the board, compare, and note in the report. Run typecheck and the help tests only.

## Manager decisions
A new review `3554c1b-UIREVIEW-UX-in-app-help1a.md` must follow this fix (review cap: this is the last round; further differences go to queue-hold).

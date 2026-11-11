## STATE (updated 2026-11-10T21:30 by claude-opus)
Last commit: (this commit) UIREVIEW-FIX-seamless-picker-to-keypad-handoff: verdict FAIL, fix task 3495a21a queued
Done: 1, 2, 3
Next action: none — fix task planning/queue/3495a21a-FIX-seamless-handoff-review.md (then review 3495a21b)
Failing: none (review only, no product code)
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-seamless-picker-to-keypad-handoff
Release: next private build (owner bug report 2026-11-10 19:20, dev-5)
Lane: A
Size: small
Depends: FIX-seamless-picker-to-keypad-handoff
Owns: planning/reports/UIREVIEW-FIX-seamless-picker-to-keypad-handoff.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Flow: picker (profile tiles) -> click a profile -> "Openingâ€¦" hand-over page in the same picker window -> the profile's keypad window appears in place (same bounds/state), picker window hidden after it.
Targets: planning/designs/concept/Login.png (and the owner's design: "keypad hidden until you click on a profile"; ONE login screen, no visible window swap).
Evidence: planning/app/shots/seamless-handoff-after-0-picker.png, seamless-handoff-after-0b-handover.png, seamless-handoff-after-1-keypad.png, the window samples planning/app/shots/seamless-handoff-after-samples.json and planning/reports/FIX-seamless-picker-to-keypad-handoff.md. Re-run the flow with `node planning/app/checks/fix-seamless-handoff.mjs review` after `npm run build` if you need fresh evidence (isolated %TEMP% data, background windows).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): judge in a second table whether the hand-over reads as one screen (brand/avatar/name position jump between hand-over page and keypad, theme or background change, caption buttons/title bar change, taskbar change), whether "Openingâ€¦" is shown long enough to be noticed and not too long, error path (profile cannot start: message on the tile page, picker stays), and the way back (Choose another profile / Switch user: picker opens in the profile window's place).

## Checkpoints
1. Read the board PNG and EVERY app shot yourself (Read the images). Check the standing owner rules in planning/CURRENT-RULES.md that apply (PIN keypad stays; no Private Browsing before unlock; hidden profiles never shown; brand A1 mark + wordmark; all-themes rule: at least Mirage + Light + High contrast for the picker page and keypad). Done when: both images of each pair were read and compared.
2. Write planning/reports/UIREVIEW-FIX-seamless-picker-to-keypad-handoff.md: verdict PASS or FAIL, then a table: element | board/intent | app | difference | severity (high = visible jump/flash/second window; medium = noticeable styling or offset; low = pixel-level). Done when the report exists and is committed (git add -f).
3. If any high or medium difference: write ONE fix task `planning/queue/3495a21a-FIX-seamless-handoff-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent task, Depends: UIREVIEW-FIX-seamless-picker-to-keypad-handoff) listing every difference, the done-when (re-run the check + Read both images + compare), and that a new review `3495a21b-UIREVIEW-...` must follow it (review-loop cap: at most one fix round, then queue-hold). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task.

## Manager decisions (already made by the builder, do not re-open)
- Separate processes stay: the picker hands over its window placement (numbers only) over the existing one-shot hand-off pipe; the profile process opens hidden at that place and says "shown" on a pipe the picker holds; only then the picker window is hidden.
- The picker uses the editor's integrated title bar and the neutral pre-unlock appearance (Mirage), so it no longer follows the Windows light/dark setting: one look before and after the swap.
- The picker window opens at the editor minimum size (1100x700) centred in the work area (was 820x620), because the profile window cannot be smaller than that.
- Known, recorded: the hand-over page's avatar sits ~15-20 px above the keypad's at 1100x700 (layout approximated in static CSS).

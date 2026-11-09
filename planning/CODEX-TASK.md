## STATE (updated 2026-11-08 by claude-opus)
Last commit: 6a5b18ca (review commit follows)
Done: 1, 2, 4 (PASS, no fix task)
Next action: none; manager writes SIGNOFF
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-UX-pin-pad-review
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-UX-pin-pad-review
Owns: planning/reports/UIREVIEW-FIX-UX-pin-pad-review.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: lock/login unlock card for a PIN profile (dots + opaque keypad) after FIX-UX-pin-pad-review.
Target: planning/designs/concept/Login.png with the owner decisions in planning/CURRENT-RULES.md (14:15 no Private Browsing before unlock; 14:44/15:48 classic PIN pad stays). Previous review: planning/reports/UIREVIEW-UX-pin-pad-classic-look-and-auto-enter.md (1 medium: emoji padlock; 6 lows).
Evidence: planning/app/shots/fixtures/login-pin-{empty,two,error}-{mirage,light,hc}-{1440x900,1366x768}.png and login-keypad-*.png, listed in planning/reports/FIX-UX-pin-pad-review.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-login-profile-chooser.mjs`.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): second table: duplicate controls; look-alike buttons; primary action prominence (âœ“ vs digits); labels/icons/tooltips; keyboard/focus; screen-reader text; 1366x768 fit; wrong-PIN feedback.

## Manager decisions already made
- Auto-enter inactive (PIN length not exposed) is not a UI difference. No Unlock button for PIN. No Private Browsing / Add profile before unlock.

## Checkpoints
1. Read the board PNG and EVERY app shot yourself. Done when each image is listed as read in the report.
2. Write planning/reports/UIREVIEW-FIX-UX-pin-pad-review.md: verdict PASS or FAIL, table element | board/old look | app | difference | severity, and the UX table; confirm each item of the previous review is fixed or justified.
3. If any high or medium difference: write ONE fix task `planning/queue/3451yh1c-FIX-UX-pin-pad-review2.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from 3451yh1a, Depends: UIREVIEW-FIX-UX-pin-pad-review) plus a review `3451yh1d-UIREVIEW-...`. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

# Task

## STATE (updated 2026-11-10 by claude-opus)
Last commit: 58431667 UX-login-keypad-iphone-style (parent); this review commit follows
Done: CP1 (16 mockups + 12 app shots read), CP2 (report), CP3 (FAIL: 4 medium -> fix task 3495b1a queued)
Next action: none (task done); 3495b1a-FIX-UX-login-keypad-iphone-style-review runs next
Failing: none (review only, no tests run)
Files in progress (uncommitted): none

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-UX-login-keypad-iphone-style
Release: next private build (owner request 2026-11-10 17:21)
Lane: A
Size: small
Depends: UX-login-keypad-iphone-style
Owns: planning/reports/UIREVIEW-UX-login-keypad-iphone-style.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screens: launch profile picker (tiles + "Sign in with username and password"), username + password form, lock screen keypad stage (after a profile click), in-session lock tiles stage, wrong PIN.
Targets (owner's words in planning/reports/UX-login-keypad-iphone-style.md, Goal): planning/mockups/login-keypad/login-keypad-{launch,pad,wrong,user}-{mirage,light}-{1366x768,1920x1080}.png.
Evidence: planning/app/shots/ux-login-keypad-*.png (from `node planning/app/checks/ux-login-keypad.mjs` after `npm run build`). Before: planning/app/shots/fix-double-login-after-*.png.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike buttons with different behaviour; priority tier; unclear labels; next step obvious; small-window (1366x768 and the 820x620 picker window) usability; keyboard/focus; all themes readable (the keys are tinted from the text colour; check Light, High contrast, Pink, Gray).

## Checkpoints
1. Read EVERY mockup PNG and EVERY app shot yourself. Also check standing rules in planning/CURRENT-RULES.md (no menu row on Login/lock; PIN keypad stays; no Private Browsing before unlock; hidden profiles never shown; brand lockup).
2. Write planning/reports/UIREVIEW-UX-login-keypad-iphone-style.md: verdict PASS or FAIL, then a table element | mockup | app | difference | severity, and the UX table.
3. If any high or medium difference: write ONE fix task `planning/queue/3495b1a-FIX-UX-login-keypad-iphone-style-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent task, Depends: UIREVIEW-UX-login-keypad-iphone-style) with every difference, the done-when (re-shoot + Read both images + compare), and a line that a new review `3495b1b-UIREVIEW-...` follows it. Review-loop cap: at most one fix round. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (already made by the builder)
- The mockup shows the menu row; the app has none on Login/lock (standing owner rule) â€” not a difference.
- In-session lock does not offer "Sign in with username and password": hidden profiles are reached from the launch picker (after "Switch user / Home" or Sign out); adding it to the lock screen would need a new picker-launch IPC path.
- "Sign in a different way" appears only when a backup method (master password, recovery key, questions) is set up; the harness profile has none.

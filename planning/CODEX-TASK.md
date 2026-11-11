## STATE (updated 2026-11-10T22:10 by claude-opus)
Last commit: (this commit) UIREVIEW-UX-login-keypad-iphone-style-2: PASS
Done: 1, 2, 3, 4
Next action: none; task done (polish in queue-hold/3495b1b-POLISH-v5-login-keypad.md; manager writes SIGNOFF)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: see CODEX-LOG line (UIREVIEW-UX-login-keypad-iphone-style-2 commit)
Model: opus
Agents: claude-opus
Id: UIREVIEW-UX-login-keypad-iphone-style-2
Release: next private build (owner request 2026-11-10 17:21)
Lane: A
Size: small
Depends: FIX-UX-login-keypad-iphone-style-review
Owns: planning/reports/UIREVIEW-UX-login-keypad-iphone-style-2.md, planning/reports/fidelity (review images only), planning/queue-hold (one polish file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: login/lock keypad after a profile click (launch picker, username form, pad, wrong PIN, in-session lock).
Targets: `planning/mockups/login-keypad/login-keypad-{launch,pad,wrong,user}-{mirage,light}-{1366x768,1920x1080}.png`.
Evidence: `planning/app/shots/ux-login-keypad-*.png` (pad + wrong in mirage, light, hc, pink, gray, studio, hardware at 1366; pad mirage/light 1920; `pad-keyboard-focus-mirage-1366`), side-by-sides `planning/reports/fidelity/FIX-login-keypad-{pad,wrong}-{mirage,light}-1366.png`, builder report `planning/reports/FIX-UX-login-keypad-iphone-style-review.md`, previous review `planning/reports/UIREVIEW-UX-login-keypad-iphone-style.md`. If a needed shot is missing, run `node planning/app/checks/ux-login-keypad.mjs` after `npm run build` (isolated data under %TEMP%).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls; look-alike buttons with different behaviour ("Other profiles" vs "Switch user / Home"); priority tier; unclear labels; next step obvious; small-window (1366x768) usability; keyboard/focus (ring only after Tab); every theme readable (all-themes gate, owner 2026-11-09 15:03).

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself (Read the images). Check the standing owner rules that apply: no menu row on Login/lock; PIN keypad stays; no Private Browsing before unlock; hidden profiles never shown; brand lockup.
2. Write planning/reports/UIREVIEW-UX-login-keypad-iphone-style-2.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity, and the UX table. Confirm each of the 4 medium findings of the first review is fixed or not.
3. **Review-loop cap (manager 2026-11-10 04:20): this is the second review; do NOT queue another fix task.** Any remaining difference (any severity) goes into ONE file `planning/queue-hold/3495b1b-POLISH-v5-login-keypad.md` (visual polish v5) with the board region and done-when per item. Then set Status: done.
4. Never change product code in this task. Commit the report (git add -f). The manager writes the SIGNOFF line.

## Manager note 2026-11-10 21:55
The manager fixed scripts/ffmpeg/msys2-build.sh (SVT-AV1 cmake: add -DCMAKE_POLICY_VERSION_MINIMUM=3.5, same as x265/libaom; CMake 4.x rejects SVT-AV1's bundled cpuinfo). Include that one-line change in your commit as-is ("build(ffmpeg): SVT-AV1 cmake policy minimum"). Do not change anything else in that file.

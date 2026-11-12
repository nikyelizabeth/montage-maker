## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) UIREVIEW-DAW-E7d report + fix task
Done: cp1, cp2, cp3 (FAIL: 1 high, 1 medium -> queue/3570c1a-FIX-DAW-E7d-review.md)
Next action: none; task done (manager SIGNOFF after the fix).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E7d
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-E7d
Owns: planning/reports/UIREVIEW-DAW-E7d.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only), planning/app/checks/uireview-daw-e7d.mjs
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screens: Music Studio mixer strip automation mode button, track header automation button, automation lanes (incl. a plugin dry/wet lane and the missing-plugin notice), plugin slot "Automate" menu entries.
Targets: the mixer/arrange boards in planning/designs/concept (MixerV2.png, MainV3.png) for placement and style; docs/spec/ux-guidelines.md.
Evidence: the daw-e7d-* shots listed in planning/reports/DAW-E7d.md (all 7 themes). If a needed shot is missing, take it with planning/app/checks/daw-e7d-automation.mjs.

UX check (owner philosophy 2026-11-08): duplicate controls; look-alike buttons with different behaviour; wrong priority tier; unclear labels/icons/tooltips; missing command registry / Ctrl K access; 1366x768 and 150 % usability; keyboard/focus; axe (zero serious/critical); every theme readable (all-themes gate). Mode button state must be readable without colour alone.
## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself. Check standing owner rules in planning/CURRENT-RULES.md that apply.
2. Write planning/reports/UIREVIEW-DAW-E7d.md: verdict PASS or FAIL, table element | board | app | difference | severity; second table for usability findings.
3. If any high or medium difference: write ONE fix task `planning/queue/3570c1a-FIX-DAW-E7d-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from 3570c, Depends: UIREVIEW-DAW-E7d) with every difference, done-when (re-shoot + Read both images + compare). Review-loop cap: no second UIREVIEW round; remaining lows go to queue-hold. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

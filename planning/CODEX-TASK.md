## STATE (updated 2026-11-20 by claude-opus)
Last commit: 09303495d 1.6.22 UIREVIEW-LAY-pip-b: waiting - depends FIX-LAY-pip-review-b (in queue-hold)
Done: none
Next action: (waiting 2nd time, expect auto queue-hold) wait until FIX-LAY-pip-review-b (now in queue-hold) is done and LAY-pip is on develop, then do cp1-cp3.
Failing: none
Files in progress (uncommitted): none (dirty entry tree not ours)

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: UIREVIEW-LAY-pip-b
Release: 1.6.22
Lane: A
Size: small
Depends: FIX-LAY-pip-review-b
Owns: planning/reports/UIREVIEW-LAY-pip-b.md, planning/reports/fidelity (review images only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Video studio, Advanced â€º Selection â€º Picture-in-picture Inspector section, and Layers â€º Place select. No concept board exists; review against docs/spec/ux-guidelines.md, Layout gallery / Layers Place patterns and CURRENT-RULES.
Evidence: planning/app/shots/lay-pip-*.png (inspector, every theme, Place select, Ctrl K), docs/help/video/picture-in-picture.md, planning/reports/FIX-LAY-pip-review-b.md and planning/reports/UIREVIEW-LAY-pip.md (the first review's findings). If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/lay-pip.mjs 1366x768`.

UX check (owner philosophy 2026-11-08): second table for duplicate controls, look-alike buttons, priority tier, labels/tooltips, registry/Ctrl K access, next step, clutter, 1366x768 usability, keyboard/focus.

## Checkpoints
1. Read EVERY app shot yourself. Confirm the 4 medium findings of UIREVIEW-LAY-pip are closed.
2. Write planning/reports/UIREVIEW-LAY-pip-b.md: verdict PASS or FAIL, difference table + usability table.
3. Review-loop cap: this is the final review. Remaining high/medium differences go to planning/queue-hold/ as one visual-polish file, not a new fix round. Then set Status: done.
Never change product code in this task. Commit the report (git add -f).

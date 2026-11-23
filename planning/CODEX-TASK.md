## STATE (updated 2026-11-22 by claude-opus)
Last commit: (this commit) UIREVIEW-VAR-UI-manager: FAIL, report + conflict shots + fix task 2100a111a
Done: 1 (14 shots read), 2 (report), 3 (fix task queued)
Next action: none — FIX-VAR-UI-manager-review (2100a111a) runs next
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-VAR-UI-manager
Release: 1.8.4
Lane: A
Size: small
Depends: VAR-UI-manager
Owns: planning/reports/UIREVIEW-VAR-UI-manager.md, planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screens: the Variations manager dialog (list, create, delete confirmation, conflict "master vs mine"), the studio-bar variation switcher (File > Variations, Ctrl K, studio bar) and the clip-inspector "Variation: <name>" section. There is NO mockup board (platform-fit task, manager decision); judge against docs/spec/ux-guidelines.md, the shared component library and CURRENT-RULES.
Evidence: planning/reports/VAR-UI-manager.md and the shots planning/app/shots/var-bar-<theme>-1366x768.png and var-manager-<theme>-1366x768.png (7 themes). The conflict list is covered by test/variationsUi.test.ts but is NOT in a shot yet: take one (master edit, then "Check against master") with planning/app/checks/var-ui-manager.mjs (extend a copy) via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check ...`.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls (switcher, File > Variations, Ctrl K reach ONE implementation each), priority tier (switcher secondary, manager secondary, create/duplicate/delete/conflicts advanced), second page selector (forbidden: the switcher is a control, not a page selector), taskbar-safe placement, 1366x768 fit, keyboard/focus, help behind "?" only, all themes (owner 2026-11-09 15:03), honest UI (inspector says other sections still change the master).
Known limits to judge, not to fix silently: only the main arrangement is covered; one own change (clip length) is editable in the variation; the other inspector sections edit the master.

## Checkpoints
1. Read EVERY app shot yourself (all 7 themes, bar + manager).
2. Write planning/reports/UIREVIEW-VAR-UI-manager.md: verdict PASS or FAIL, then a table: element | expectation | app | difference | severity (high / medium / low). List MISSING items with their reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/2100a111a-FIX-VAR-UI-manager-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from VAR-UI-manager, Depends: UIREVIEW-VAR-UI-manager) listing every difference and the done-when (re-shoot + Read both images). Review-loop cap (manager 2026-11-10 04:20): no second review round for minor polish; minor polish goes to queue-hold. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions
- Review-loop cap applies: at most ONE fix round.

# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-MX5c-strip-insert-send-slots-ui
Release: 1.6.11
Lane: A
Size: small
Depends: MX5c-strip-insert-send-slots-ui
Owns: planning/reports/UIREVIEW-MX5c-strip-insert-send-slots-ui.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screen: Music mixer strip insert chips and send bars, and the new "Effects on <track>" dialog they open (built-in insert editor + sends).
Targets: planning/designs/concept/MixerV2.png (strip chips and send bars) and MainV3.png (docked mixer).
Evidence: planning/reports/fidelity/MX5c-mixer-strip.png and the shots planning/app/shots/mx5c-strip-before-*, mx5c-strip-after-*, mx5c-dialog-insert-*, mx5c-dialog-send-* (1280x800 and 1366x768), listed in planning/reports/MX5c-strip-insert-send-slots-ui.md. Missing shots (other themes, 150 %): take them with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mx5c-strip-slots.mjs` (extend a copy for themes if needed).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond the board, judge in a second table: duplicate controls (send level now lives only in the dialog; ⋯ › Sends… opens it); look-alike controls with different behaviour (built-in chip opens the dialog, plugin chip opens the plugin's own window); priority tier; labels/tooltips; registry/Ctrl K access ("Effects and sends…"); next step obvious (empty "–" row adds an effect, "Sends" caption adds a send); 1366x768 usability; keyboard/focus (chips and send bars are tab stops; the dialog focuses the clicked send's slider); all themes (owner 2026-11-09 15:03). Builder deviations are recorded in planning/design/DESIGN-DECISIONS.md (2026-11-13 MX5c entry).
## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself. Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row; honest UI: no control that does nothing; tokens/typography; help text behind "?" only).
2. Write planning/reports/UIREVIEW-MX5c-strip-insert-send-slots-ui.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity (high / medium / low). List MISSING items with their stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/MX5c1a-FIX-MX5c-strip-insert-send-slots-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from MX5c, Depends: UIREVIEW-MX5c-strip-insert-send-slots-ui) listing every difference with the board region to match and the done-when (re-shoot + Read both images + compare). Review-loop cap (manager 2026-11-10 04:20): no second review round for minor polish; minor polish goes to queue-hold. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions
- The editor opens from the chip in the existing modal surface (same as "Plugins on <track>"), not a new panel (MX5c manager decision; recorded in DESIGN-DECISIONS.md).
- Gain reduction, width and polarity controls are out of scope (MX5a, MX5b).

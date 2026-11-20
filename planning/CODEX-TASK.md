## STATE (updated 2026-11-19 by claude-opus)
Last commit: (this commit) UIREVIEW-UI-builtin-fx-editors-dynamics-time: FAIL, fix task 3589i1a queued
Done: 1, 2, 3
Next action: none (task done; fix task planning/queue/3589i1a-FIX-UI-builtin-fx-editors-dynamics-time-review.md queued, then review 3589i1b)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-UI-builtin-fx-editors-dynamics-time
Release: 1.6.11
Lane: A
Size: small
Depends: UI-builtin-fx-editors-dynamics-time
Owns: planning/reports/UIREVIEW-UI-builtin-fx-editors-dynamics-time.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Music Mix view, built-in effect editors part 2 (compressor, gate, limiter, delay, reverb, chorus/flanger, saturation, utility) docked in InsertStrip.
Targets: no board exists for effect editors; judge against planning/designs/concept/MixerV2.png styling and docs/spec/ux-guidelines.md, and consistency with the 3589h editors.
Evidence: the shots listed in planning/reports/UI-builtin-fx-editors-dynamics-time.md. If a needed shot is missing, take it via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>` (all 7 themes; 1440x900 and 1366x768).

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): second table for duplicate controls, look-alikes, priority tier, labels/tooltips, registry/Ctrl K access, obvious next step, clutter, 1366x768 usability, keyboard/focus, a GR meter that shows nothing honest when the engine is stopped, zero critical a11y violations.

## Checkpoints
1. Read MixerV2.png and EVERY app shot yourself. Check standing owner rules in planning/CURRENT-RULES.md.
2. Write planning/reports/UIREVIEW-UI-builtin-fx-editors-dynamics-time.md: verdict PASS or FAIL, then a table: element | reference | app | difference | severity.
3. If any high or medium difference: write ONE fix task `planning/queue/3589i1a-FIX-UI-builtin-fx-editors-dynamics-time-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from 3589i, Depends: UIREVIEW-UI-builtin-fx-editors-dynamics-time) listing every difference, done-when (re-shoot + Read both images + compare), and that review `3589i1b-UIREVIEW-...-fix` must follow (last round). Then Status: done.
4. If PASS: Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

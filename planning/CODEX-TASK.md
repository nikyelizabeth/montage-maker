## STATE (updated 2026-11-12 by claude-opus)
Last commit: 0758dc99 1.6.11 ui: UIREVIEW-UI-builtin-fx-editors waiting
Done: none (Result: waiting x2; Depends UI-builtin-fx-editors not done, 3589b/3589g still queued)
Next action: re-run after 3589b -> 3589c -> 3589g -> 3589h land and 3499t is merged
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: UIREVIEW-UI-builtin-fx-editors
Release: 1.6.11
Lane: A
Size: small
Depends: UI-builtin-fx-editors
Owns: planning/reports/UIREVIEW-UI-builtin-fx-editors.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Music Mix view, built-in effect editors docked in InsertStrip (generic editor + EQ editor).
Targets: no board exists for effect editors; judge against planning/designs/concept/MixerV2.png styling (strip, chips, tokens) and docs/spec/ux-guidelines.md.
Evidence: the shots listed in planning/reports/UI-builtin-fx-editors.md. If a needed shot is missing, take it with the existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>` (all 7 themes; 1440x900 and 1366x768).

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): also judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; wrong priority tier; unclear labels/icons/tooltips; actions not in the command registry or missing Ctrl K/menu access; next step not obvious; clutter vs wasted space; 1366x768 usability; keyboard/focus; EQ nodes usable by keyboard; zero critical a11y violations.

## Checkpoints
1. Read MixerV2.png and EVERY app shot yourself. Check standing owner rules in planning/CURRENT-RULES.md (menu row, help text out of the way, honest UI, tokens/typography, all-themes gate).
2. Write planning/reports/UIREVIEW-UI-builtin-fx-editors.md: verdict PASS or FAIL, then a table: element | reference | app | difference | severity (high/medium/low).
3. If any high or medium difference: write ONE fix task `planning/queue/3589h1a-FIX-UI-builtin-fx-editors-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from 3589h, Depends: UIREVIEW-UI-builtin-fx-editors) listing every difference, done-when (re-shoot + Read both images + compare), and a line that review `3589h1b-UIREVIEW-UI-builtin-fx-editors-fix` must follow (review-loop cap: that is the last round). Then Status: done.
4. If PASS: Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

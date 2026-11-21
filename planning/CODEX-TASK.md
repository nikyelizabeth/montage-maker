## STATE (updated 2026-11-20T00:00 by claude-opus)
Last commit: (this commit) UIREVIEW-3715c1b: FAIL, 2 medium (help glyph as warning, hit target < 24px), fix task 3715c1b1a queued
Done: cp1, cp2, cp3
Next action: none; fix task planning/queue/3715c1b1a-FIX-3715c1b-review.md queued.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: (this commit; see CODEX-LOG)
Model: opus
Agents: claude-opus
Id: UIREVIEW-3715c1b
Release: 1.6.12 follow-up (not a release blocker)
Lane: A
Size: small
Depends: 3715c1b-FIX-insert-editor-device-backend-rate
Owns: planning/reports/UIREVIEW-3715c1b.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screen: Music Studio effects, Hardware insert editor ping row (Round trip readout, Ping button, shared-mode warning icon + tooltip, "measurements disagree" status text) from 3715c1a + 3715c1b.
Target: there is no board for this row; judge against docs/spec/ux-guidelines.md, the existing insert editor (docs/help/music/images/hardware-insert.png) and planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md.
Evidence: the shots listed in planning/reports/3715c1b-*.md. If a needed shot is missing, take it with the existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>` (mirage/light/hc; 1440x900 and 1366x768).

UX check: icon meaning clear (warning vs help glyph), tooltip readable in every theme, keyboard focus visible, no layout shift of the Ping row, error text wraps inside the editor at 1366x768 and 150 %, no long hint line in the working UI (help-text rule).
## Checkpoints
1. Read EVERY app shot yourself. Check the standing owner rules in planning/CURRENT-RULES.md that apply.
2. Write planning/reports/UIREVIEW-3715c1b.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity.
3. If any high or medium difference: write ONE fix task `planning/queue/3715c1b1a-FIX-3715c1b-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from 3715c1b, Depends: UIREVIEW-3715c1b) listing every difference and its done-when, and a line that a new review `3715c1b1b-UIREVIEW-...` must follow it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

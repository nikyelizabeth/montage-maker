## STATE (updated 2026-11-14 by claude-opus, session 4)
Last commit: (this session) UIREVIEW-FEATURE-convolution-reverb: verdict FAIL (4 medium), fix task 3705a1a queued
Done: cp1, cp2, cp3
Next action: none; task done. The fix runs as queue/3705a1a-FIX-FEATURE-convolution-reverb-review.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Overlap-ok: yes (manager 2026-11-14)
Model: opus
Agents: claude-opus
Id: UIREVIEW-FEATURE-convolution-reverb
Release: 1.6.12
Lane: A
Size: small
Depends: FEATURE-convolution-reverb-user-ir
Owns: planning/reports/UIREVIEW-FEATURE-convolution-reverb.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: the convolution reverb editor in **Effects on <track>** (Music Studio): IR choice, knobs, decay drawing, IR source + import button and readout (added by 3591a).
Targets: the existing built-in effect editor pattern (planning/designs/concept boards used by UI-builtin-fx-editors; see planning/reports/UI-builtin-fx-editors*.md for the board names) and docs/spec/ux-guidelines.md.
Evidence: the shots listed in planning/reports/FEATURE-convolution-reverb-user-ir.md. If a needed shot is missing, take it with the existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>` (every theme; 1440x900 and 1366x768).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; control in the wrong priority tier; unclear labels/tooltips (does "Impulse response", "Decay trim" read clearly?); import action missing from Ctrl K; next step not obvious; clutter; 1366x768 usability; keyboard/focus; screen reader names (zero critical a11y violations).
## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself. Check the standing owner rules in planning/CURRENT-RULES.md that apply (honest UI: no control that does nothing; tokens/typography; help text behind "?" only).
2. Write planning/reports/UIREVIEW-FEATURE-convolution-reverb.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity.
3. If any high or medium difference: write ONE fix task `planning/queue/3591a1a-FIX-FEATURE-convolution-reverb-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from 3591a, Depends: UIREVIEW-FEATURE-convolution-reverb) listing every difference, done-when (re-shoot + Read both images + compare). Review-loop cap: at most one fix round. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).







## Manager 2026-11-14 17:53
Dependency done (convolution user-IR + finish merged). Run the review now.

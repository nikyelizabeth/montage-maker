## STATE (updated 2026-11-11T23:30 by claude-opus)
Last commit: 5f3b7316 FEATURE-jpeg2000-master-export cp5 (review commit follows)
Done: cp1 (boards ExportV1/V2, existing Advanced shot, 7 J2K shots read), cp2 (report: FAIL, 5 medium/4 low), cp3 (fix task planning/queue/3514mb1a-FIX-UX-jpeg2000-master-export-review.md queued)
Next action: none (runner promotes 3514mb1a next).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FEATURE-jpeg2000-master-export
Release: 1.6.11
Lane: A
Size: small
Depends: FEATURE-jpeg2000-master-export
Owns: planning/reports/UIREVIEW-FEATURE-jpeg2000-master-export.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Video studio Export dialog, Advanced view, format "JPEG 2000 master" and its options (quality, bit depth, colour, wrapper) and the export result message.
Targets: no board exists for this option; judge against the existing Advanced export view (planning/designs/concept export boards listed in planning/designs/concept/INDEX.md) and docs/spec/ux-guidelines.md.
Evidence: the shots listed in planning/reports/FEATURE-jpeg2000-master-export.md. If a needed shot is missing, take it with the task's check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>` (mirage/light/hc; 1440x900 and 1366x768).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the existing view, also judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; control in the wrong priority tier; unclear labels (must say "JPEG 2000 master", never "DCP"/"DCI-compliant"); disabled combinations without a one-line reason; next step not obvious; small-window (1366x768) usability; keyboard/focus; every theme readable.
## Checkpoints
1. Read EVERY reference board PNG and EVERY app shot yourself. Also check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, "Music Video" naming, AI button + estimate chip, honest UI, tokens/typography, all themes).
2. Write planning/reports/UIREVIEW-FEATURE-jpeg2000-master-export.md: verdict PASS or FAIL, then a table: element | reference | app | difference | severity (high/medium/low).
3. If any high or medium difference: write ONE fix task `planning/queue/3514mb1a-FIX-UX-jpeg2000-master-export-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent task, Depends: UIREVIEW-FEATURE-jpeg2000-master-export) listing every difference, the done-when (re-shoot + Read both images + compare), and that a new review `3514mb1b-UIREVIEW-...` must follow it (review-loop cap: at most one fix round). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## STATE (updated 2026-11-11 session 2 by claude-opus)
Last commit: a7563888 UIREVIEW-UX-export-normal-and-advanced-build: waiting
Done: none (Result: waiting, second time -> queue-hold by runner)
Next action: wait until 3511c UX-export-normal-and-advanced-build (still Status: queued, no shots report) is done, then run checkpoints 1-4.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: UIREVIEW-UX-export-normal-and-advanced-build
Release: 1.6.10
Lane: A
Size: small
Depends: UX-export-normal-and-advanced-build
Owns: planning/reports/UIREVIEW-UX-export-normal-and-advanced-build.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: the Export window, Normal and Advanced views, in Video, Music and Music Video.
Targets: planning/mockups/export-normal-advanced/01-normal.html and 02-advanced.html (HTML boards; open the variants listed in INDEX.md) and the spec planning/design/EXPORT-DIALOG.md.
Evidence: the shots listed in planning/reports/UX-export-normal-and-advanced-build.md. If a needed shot is missing, take it with the existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>` (all 7 themes; 1366x768 and 1920x1080).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; wrong priority tier; unclear labels; actions missing from the command registry / Ctrl K; next step not obvious; clutter vs wasted space; small-window usability; keyboard/focus; the view switch staying in the same place; no fake (disabled, never-working) controls. Deviations are OK only if Flexible-tier and recorded with a reason; Protected-tier deviations are high severity.

## Checkpoints
1. Read the spec, open/read the boards and EVERY app shot yourself. Check the standing owner rules in planning/CURRENT-RULES.md (menu row, "Music Video" naming, estimate chip, honest UI, tokens, all themes).
2. Write planning/reports/UIREVIEW-UX-export-normal-and-advanced-build.md: verdict PASS or FAIL, then element | board | app | difference | severity.
3. If any high or medium difference: write ONE fix task `planning/queue/3511c1a-FIX-UX-export-normal-and-advanced-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the build task, Depends: UIREVIEW-UX-export-normal-and-advanced-build) listing every difference, the done-when (re-shoot + Read both images + compare). Review-loop cap: at most one fix round; further polish goes to queue-hold. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) 1.6.9 UIREVIEW-DAW-D17d Mix-as dialog re-review
Done: 1, 2, 3
Next action: none; task done. 3459c1a fixes the primary-button style, 3459c1b re-reviews.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-D17d-export-dialog
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: small
Depends: DAW-D17d, FIX-UIREVIEW-DAW-D17-export-dialog
Owns: planning/reports/UIREVIEW-DAW-D17d-export-dialog.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Mix-as dialog (RenderMixDialog: Export as / Files stems selector, Format, MP3 quality, Range, Tail, Title tag, Master and dither checkboxes).
Targets: planning/designs/concept/ExportV2.png (Presets > Audio, Stems tab intent; the board does not draw the Stems tab content).
Evidence: the D17d shots (Stems, 1366x768 and 1440x900, mirage and light) listed in planning/reports/DAW-D17d.md. Previous review: planning/reports/UIREVIEW-DAW-D17-export-dialog.md and the fix report planning/reports/FIX-UIREVIEW-DAW-D17-export-dialog.md. If a needed shot is missing, take it with the existing D17d check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>`.

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; wrong priority tier; unclear labels/icons/tooltips; actions not in the command registry or missing shortcut/menu/Ctrl K access; next step not obvious; clutter vs wasted space; small-window (1366x768) usability incl. scrolling; keyboard/focus. Builder deviations are OK only if Flexible-tier and recorded with a reason; a Protected-tier deviation is high.

## Checkpoints
1. Read the board PNG and EVERY app shot yourself. Check the standing owner rules in planning/CURRENT-RULES.md that apply (help text out of the way; shared components; honest UI; tokens/typography; taskbar-safe dialog).
2. Write planning/reports/UIREVIEW-DAW-D17d-export-dialog.md: verdict PASS or FAIL, the table element | board | app | difference | severity, and whether each medium finding of the previous review is now fixed. MISSING items with their reason separately (the unified full-page Export screen is a known MISSING).
3. If any high or medium difference: write ONE fix task `planning/queue/3459c1a-FIX-UIREVIEW-DAW-D17d-export-dialog.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from 3459b1a, Depends: UIREVIEW-DAW-D17d-export-dialog) with every difference, the done-when (re-shoot + Read both images + compare), and a following review `3459c1b-UIREVIEW-...` (copy this file's structure). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## STATE (updated 2026-11-11 by claude-opus)
Last commit: (this commit) UIREVIEW-FIX-UX-export-normal-and-advanced-review: verdict PASS
Done: 1, 2, 3
Next action: none (task done; low items in queue-hold/3511c1c)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-UX-export-normal-and-advanced-review
Release: 1.6.10
Lane: A
Size: small
Depends: FIX-UX-export-normal-and-advanced-review
Owns: planning/reports/UIREVIEW-FIX-UX-export-normal-and-advanced-review.md, planning/reports/fidelity (review images only), planning/queue-hold (polish file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: the export window (Video, Music Video: "Export video"; Music: "Mix as audio file"), Normal and Advanced views.
Targets: planning/mockups/export-normal-advanced/01-normal.html, 02-advanced.html (PNG renders planning/app/shots/board-export-*.png); spec planning/design/EXPORT-DIALOG.md; previous review planning/reports/UIREVIEW-UX-export-normal-and-advanced-build.md.
Evidence: planning/reports/fidelity/export-{normal,advanced}-{video,music}-1920.png, export-normal-combined-1920.png and the shots listed in planning/reports/FIX-UX-export-normal-and-advanced-review.md (planning/app/shots/ux-export-<studio>-<view>-<theme>-<size>.png, 7 themes x 1366x768 + 1920x1080). If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-export-normal-advanced.mjs <size> [themes]` (after `npm run build`).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge in a second table: duplicate controls; look-alike buttons with different behaviour; wrong priority tier; unclear labels; registry/Ctrl K access; next step obvious; clutter vs wasted space; 1366x768 usability; keyboard/focus. Deviations from the board are OK only if Flexible-tier and recorded with a reason; a Protected-tier deviation is high.

## Review-loop cap (manager 2026-11-10 04:20)
This is the second and LAST review of this screen. Do NOT queue another fix task. Any remaining high difference: say so in the report as a release concern for the manager. Remaining medium/low differences: write ONE file `planning/queue-hold/3511c1c-POLISH-export-normal-and-advanced.md` (visual polish v5) listing them.

## Checkpoints
1. Read EVERY board PNG and the app shots yourself (Read the images; do not rely on the builder's report). Check the 5 medium findings of the previous review are fixed: (a) Normal|Advanced switch does not move (window coordinates) in any window/size; (b) summary line carries â‰ˆ size Â· time; (c) estimate is one footer line with "Estimate details"; (d) Advanced Video starts with nav + pane, no Quick choice; (e) Music footer Cancel left of the primary. Check standing owner rules (menu row; Music Video naming; estimate chip; honest UI; tokens; all themes). Done when: every item has a row with evidence.
2. Write planning/reports/UIREVIEW-FIX-UX-export-normal-and-advanced-review.md: verdict PASS or FAIL, board | app | difference | severity table, UX table, MISSING items with reasons. Done when: report committed (git add -f).
3. Per the cap above: polish file in queue-hold if anything medium/low remains; set Status: done.

# Manager decisions already made
- (3511c) Footer keeps Cancel + Export, no "Add to queue". Titles "Export video" / "Mix as audio file". Music Advanced one pane with headed groups. Music Video sound goals hand over to the Music mix window.
- (3511c1a) Fixed window height per window (Video min(820px, work area), Music min(640px, work area)) keeps the header still; body scrolls.
- (3511c1a) The YouTube / Phone / TV quick choice was removed from Advanced (Normal's goal cards + Where do that job).
- (3511c1a) Music primary label stays "Choose file and renderâ€¦" (honest: a file dialog opens); only the order changed.
- (3511c1a, builder decision) Music has no size/time estimate in its summary or footer: the audio engine has no estimate service yet; the footer shows the mix summary (recorded, not faked).

Commit the report; subject ends with "(Claude)".

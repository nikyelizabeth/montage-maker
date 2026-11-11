## STATE (updated 2026-11-11 by claude-opus)
Last commit: (this commit) UIREVIEW report + fix task 3511c1a
Done: 1, 2, 3 (verdict FAIL: 4 medium, 0 high; fix task planning/queue/3511c1a-FIX-UX-export-normal-and-advanced-review.md)
Next action: none - task done.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-UX-export-normal-and-advanced-build
Release: 1.6.10
Lane: A
Size: small
Depends: UX-export-normal-and-advanced-build (done 2026-11-11 by claude-opus; re-queued by the builder because the earlier copy waited twice before the build existed and sits in planning/queue-hold/UIREVIEW-UX-export-normal-and-advanced-build-waiting.md â€” Manager: that held copy can go to _to_delete)
Owns: planning/reports/UIREVIEW-UX-export-normal-and-advanced-build.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: the Export window, Normal and Advanced views, in Video, Music and Music Video.
Targets: planning/mockups/export-normal-advanced/01-normal.html and 02-advanced.html (HTML boards; PNG renders: planning/app/shots/board-export-*.png, made by planning/app/checks/ux-export-boards-shot.mjs) and the spec planning/design/EXPORT-DIALOG.md, plus the 4 notes in planning/mockups/export-normal-advanced/SIGNOFF.md.
Evidence: planning/reports/UX-export-normal-and-advanced-build.md (difference table, side-by-sides planning/reports/fidelity/export-*.png) and planning/app/shots/ux-export-<studio>-<view>-<theme>-<size>.png (84 shots). If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-export-normal-advanced.mjs <1366x768|1920x1080> [themes]` (after `npm run build`).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; wrong priority tier; unclear labels; actions missing from the command registry / Ctrl K; next step not obvious; clutter vs wasted space; small-window usability; keyboard/focus; the view switch staying in the same place; no fake (disabled, never-working) controls. Deviations are OK only if Flexible-tier and recorded with a reason; Protected-tier deviations are high severity.

# Manager decisions already made (by the build, 3511c)
1. Footer keeps Cancel + Export (Export already queues the job); no separate "Add to queue" button (one command = one control).
2. Music Advanced shows Audio / Range and parts / Metadata as headed groups in one pane (only 3 Music groups exist).
3. Titles stay "Export video" / "Mix as audio file".
4. Music Video sound goals hand over to the Music mix window.

## Checkpoints
1. Read the spec, open/read the boards and EVERY relevant app shot yourself. Check the standing owner rules in planning/CURRENT-RULES.md (menu row, "Music Video" naming, estimate chip, honest UI, tokens, all themes). Done when: every board + shot listed in the report as read.
2. Write planning/reports/UIREVIEW-UX-export-normal-and-advanced-build.md: verdict PASS or FAIL, then element | board | app | difference | severity. Done when: the file has both tables.
3. If any high or medium difference: write ONE fix task `planning/queue/3511c1a-FIX-UX-export-normal-and-advanced-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the build task, Depends: UIREVIEW-UX-export-normal-and-advanced-build) listing every difference, the done-when (re-shoot + Read both images + compare). Review-loop cap: at most one fix round; further polish goes to queue-hold. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f); subject ends with "(Claude)".

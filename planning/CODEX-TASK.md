## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) UIREVIEW-UX-shared-curve-editor-b verdict FAIL
Done: 1, 2, 3
Next action: none (task done; fix task 3554eb1a queued)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-UX-shared-curve-editor-b
Release: 1.6.11
Lane: A
Size: small
Depends: UX-shared-curve-editor-b
Owns: planning/reports/UIREVIEW-UX-shared-curve-editor-b.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: the shared curve lane in (a) the Video keyframe lane under the Timeline and (b) the Music Studio arrangement automation lanes (volume lane, pan lane). There is no board for these lanes: judge against the existing keyframe lane look ("keep the lane's existing look", manager decision) and consistency between (a) and (b).
Evidence (builder's real-app shots, 1440x900, 7 themes each): planning/app/shots/ux-curve-lane-video-<theme>-1440x900.png and ux-curve-lane-music-<theme>-1440x900.png (themes: mirage, studio, hardware, light, gray, pink, hc); check results planning/app/shots/ux-curve-lane-results.json (16/16); report planning/reports/UX-shared-curve-editor-b.md. Check script: planning/app/checks/ux-curve-lane.mjs (rerun with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-curve-lane.mjs` if a shot is missing).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): also judge, in a second table: duplicate controls; look-alike controls with different behaviour (same diamond in both lanes must behave the same: select, drag, box select, Delete, Ctrl+C/V, right-click easing menu); discoverability of "double-click adds a point" in the arrangement lane (tooltip on the lane label only: is that enough?); the half-clipped first diamond at the lane's left edge (point at time 0); small-window usability; keyboard/focus (Tab to the lane, Delete, Ctrl+A, Ctrl+C/V); all-themes gate (readable, diamonds and selected state visible in every theme; hc especially); unclear labels/notes ("Copied 1 point", "Pasted n points, skipped m").

## Checkpoints
1. Read EVERY shot yourself (Read the images; do not rely on the builder's report). Check the standing owner rules in planning/CURRENT-RULES.md that apply (all-themes gate, honest UI, tokens).
2. Write planning/reports/UIREVIEW-UX-shared-curve-editor-b.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity (high = clearly visible / broken; medium = noticeable; low = pixel-level), then the usability table.
3. If any high or medium difference: write ONE fix task `planning/queue/3554eb1a-FIX-UX-shared-curve-editor-b-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent task, Depends: UIREVIEW-UX-shared-curve-editor-b) listing every difference with the done-when (re-shoot + Read both images + compare), and a line that a new review `3554eb1b-UIREVIEW-...` must follow it. Review-loop cap (CURRENT-RULES): at most ONE fix round; further differences go to queue-hold. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

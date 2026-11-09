## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) UIREVIEW-DAW-D16b-review2
Done: checkpoints 1-3 (all shots Read, report written: FAIL 1 medium N8, fix task 3452b1d1 queued)
Next action: none; task done, fix task 3452b1d1-FIX-UX-DAW-D16b-review3 queued (review 3452b1d2 to follow).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-D16b-review2
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-UX-DAW-D16b-review2
Owns: planning/reports/UIREVIEW-DAW-D16b-review2.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this change; review it strictly and independently. Screen: Music Studio piano roll â€º More popover with the real-time bounce controls (Freeze track, Bounce to audio, Mode, "Recording in real timeâ€¦" + Cancel).
Targets: the findings of planning/reports/UIREVIEW-DAW-D16b-fix.md (N1 medium: More popover clipped by the lower panel at 1366x768 / 125 %; N2 Sampler on the bounce row; N3 Mode label not dimmed; N4 HC disabled text; N6 status/Cancel lost on remount) and the standing owner rules (taskbar-safe: popovers stay inside the work area).
Evidence: the shots listed in planning/reports/FIX-UX-DAW-D16b-review2.md (planning/app/shots/rt-bounce-*.png, incl. rt-bounce-remount-recording-1366x768.png and rt-bounce-idle-mirage-1366x768-125.png) and docs/help/music/images/instrument-bounce-realtime.png. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/rt-bounce.mjs` (npm run build first).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond the findings, judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; wrong priority tier; unclear labels/tooltips; actions not in the command registry or missing Ctrl K access; next step not obvious; clutter vs wasted space; small-window (1366x768) usability; keyboard/focus. Also judge whether the popover being placed relative to a More button that is scrolled out of view (lower panel scrolled by focus; see report "Codex decisions") is acceptable.

## Checkpoints
1. Read EVERY app shot listed above yourself (Read the images; do not rely on the builder's report). Check the applicable owner rules in planning/CURRENT-RULES.md (menu row, "Music Video" naming, AI button + estimate chip, honest UI, tokens/typography, taskbar-safe popovers).
2. Write planning/reports/UIREVIEW-DAW-D16b-review2.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity (high = clearly visible / wrong layout or missing element; medium = noticeable styling; low = pixel-level), and the usability table. List MISSING items with their stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/3452b1d1-FIX-UX-DAW-D16b-review3.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from FIX-UX-DAW-D16b-review2, Depends: UIREVIEW-DAW-D16b-review2) listing every difference with the done-when (re-shoot + Read the images + compare), and a line that a new review `3452b1d2-UIREVIEW-DAW-D16b-review3` must follow it (copy this file's structure). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (already made)
- Offline stays the default; Real-time forced only for real-time-only or hardware inserts (DAW-D16b). Progress stays in Jobs; the pane shows status + elapsed time + Cancel only.
- Command ids `music.freezeTrack` / `music.bounceTrack` / `music.cancelBounce`; Cancel listed in Ctrl K, disabled unless a real-time bounce runs.
- N5 (Esc cancels only while Cancel is focused) and N7 ("Edit" command category) accepted, no change.
- Builder (FIX-UX-DAW-D16b-review2): More popover uses the shared usePopoverPlace (fixed, inside the window, flips above when there is no room below, own scroll only when the window is too small); z-index 30 so toasts (40) stay on top. N4: no HC token change (disabled controls are WCAG-exempt and the theme has no own disabled-contrast rule). The chosen Mode is kept per track for the session (remount keeps it).

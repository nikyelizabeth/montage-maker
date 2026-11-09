# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-D16b-review3
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-UX-DAW-D16b-review3
Owns: planning/reports/UIREVIEW-DAW-D16b-review3.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this change; review it strictly and independently. Screen: Music Studio piano roll › More popover with the real-time bounce controls (Freeze track, Bounce to audio, Mode, "Recording in real time…" + Cancel).
Targets: the findings of planning/reports/UIREVIEW-DAW-D16b-review2.md (N8 medium: popover detached from a More button scrolled out of view, covering Collapse / the tab row; N9 help image showing that state; N10 popover not re-measured when the status row appears) and the standing owner rules (taskbar-safe: popovers stay inside the work area).
Evidence: the shots listed in planning/reports/FIX-UX-DAW-D16b-review3.md (planning/app/shots/rt-bounce-*.png, incl. rt-bounce-flip-recording-1280x800.png, rt-bounce-help-recording-1920x1080.png, rt-bounce-ctrlk-cancel-1366x768.png, rt-bounce-remount-recording-1366x768.png) and docs/help/music/images/instrument-bounce-realtime.png. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/rt-bounce.mjs` (npm run build first).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond the findings, judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; wrong priority tier; unclear labels/tooltips; actions not in the command registry or missing Ctrl K access; next step not obvious; clutter vs wasted space; small-window (1366x768) usability; keyboard/focus. Also judge the builder's decisions listed below (flip-above covering part of the tab row; Collapse overlap tolerance; help image from a 1920x1080 shot; scroll-back on open/content change/focus vs pin on a plain user scroll).

## Checkpoints
1. Read EVERY app shot listed above yourself (Read the images; do not rely on the builder's report). Check the applicable owner rules in planning/CURRENT-RULES.md (menu row, "Music Video" naming, AI button + estimate chip, honest UI, tokens/typography, taskbar-safe popovers).
2. Write planning/reports/UIREVIEW-DAW-D16b-review3.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity (high = clearly visible / wrong layout or missing element; medium = noticeable styling; low = pixel-level), and the usability table. List MISSING items with their stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/3452b1d3-FIX-UX-DAW-D16b-review4.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from FIX-UX-DAW-D16b-review3, Depends: UIREVIEW-DAW-D16b-review3) listing every difference with the done-when (re-shoot + Read the images + compare), and a line that a new review `3452b1d4-UIREVIEW-DAW-D16b-review4` must follow it (copy this file's structure). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (already made)
- Offline stays the default; Real-time forced only for real-time-only or hardware inserts (DAW-D16b). Progress stays in Jobs; the pane shows status + elapsed time + Cancel only.
- Command ids `music.freezeTrack` / `music.bounceTrack` / `music.cancelBounce`; Cancel listed in Ctrl K, disabled unless a real-time bounce runs.
- N4 (HC disabled token unchanged), N5 (Esc cancels only while Cancel is focused) and N7 ("Edit" category) accepted, no change. `<details>` + shared usePopoverPlace stays (no outside-click close); z-index 30 under toasts (40).
- Builder (FIX-UX-DAW-D16b-review3): the shared usePopoverPlace re-places on any scroll (capture), window resize, popover size/content change (ResizeObserver + MutationObserver) and focus moves. When the anchor is outside its scroll area's visible part on open, on a content change or after a focus move, it is scrolled back into view (`block: 'nearest'`); on a plain user scroll it is not fought: the anchor is pinned to the visible edge of its scroll area. Note clicks focus with preventScroll. The More popover is right-aligned to the More button (it ends the toolbar). At 1280x800 / 1366x768 the visible lower panel (about 120-143 px, clipped by the page layout, pre-existing) has no room under More for the recording popover, so it flips above, attached to the visible button, covering the tab labels above it (unavoidable for a 560 px popover over a full-width tab row); Collapse stays readable and clickable (at most a 7 px edge strip overlapped at 1366). The help image comes from a 1920x1080 recording shot where the popover hangs below and covers no tab.

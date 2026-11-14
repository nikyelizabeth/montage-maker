# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-G2-fix
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-DAW-G2-review
Owns: planning/reports/UIREVIEW-DAW-G2-fix.md, planning/reports/fidelity (review images only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this fix; review it strictly and independently. Screen: Music Studio "Plugins on <track>" dialog, Instrument + Outputs sections of a multi-output instrument, and the docked mixer after "Show in mixer". Reference: planning/reports/UIREVIEW-DAW-G2.md (findings #1-#5) and the E3b dialog shots planning/app/shots/daw-e3b-fix-dialog-*-1366x768.png.
Evidence: planning/reports/FIX-DAW-G2-review.md and the shots it lists: planning/app/shots/daw-g2-outputs-{7 themes}-1366x768.png, daw-g2-outputs-mixer-{7 themes}-1366x768.png, daw-g2-outputs-focus-mirage-1366x768.png, daw-g2-outputs-mirage-1440x900.png; help image docs/help/music/images/multi-output-instruments*.png. If a needed shot is missing, re-run `npm run harness:outputs` (needs npm run build + build:native).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond the review findings, judge in a second table: duplicate controls; look-alike controls with different behaviour (the locked Output 1 box vs live boxes; the ghost "Show in mixer" button vs plain text); priority tier; label clarity; discoverability of the result; small-window (1366x768) usability; keyboard/focus; all 7 themes readable.

## Checkpoints
1. Read EVERY listed app shot yourself (Read the images; do not rely on the builder's report). Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, brand, help text out of the way, honest UI, tokens, taskbar-safe, all themes). Done when: every image path is listed in the report as read.
2. Write planning/reports/UIREVIEW-DAW-G2-fix.md: verdict PASS or FAIL, then a table: element | review finding | app now | difference | severity. Findings #3 (bus names: host reports none, protocol change out of scope) is MISSING-with-reason, not a failure if the reason holds. Done when: the report has both tables and a verdict.
3. Review-loop cap (manager 2026-11-10 04:20): this is the LAST review round for DAW-G2. Remaining high/medium differences go to ONE file in planning/queue-hold/ (visual polish), NOT a new fix round in planning/queue. Then set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (already made by the fix task)
- "Show in mixer" is a ghost Button (the shared library has no link variant) beside the "Mixer channel: …" hint; it selects the strip and scrolls the mixer to it; nothing else opens; when the strip is not on screen the dialog says so.
- Latency text moved from the slot header to the start of the stats line, so the plugin name keeps the header.
- Output 1 uses the shared Checkbox `locked` state (aria-disabled, accent tick kept, label muted) instead of a natively disabled box.
- The "silent outputs" notice is hidden while the instrument restarts and until the host reports for the current request (no timer).
- Output bus names are not shown: the host reports counts only; no native/protocol change in this round.

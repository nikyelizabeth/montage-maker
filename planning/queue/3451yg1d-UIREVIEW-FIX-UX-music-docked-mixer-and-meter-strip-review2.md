# Task

Status: ready
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip-review2
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-UX-music-docked-mixer-and-meter-strip-review2
Owns: planning/reports/UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip-review2.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Music Arrange view (docked mixer) and Mix view, meter strip under the transport, after the fix task 3451yg1c.
Targets: planning/designs/concept/MainV3.png (Arrange, docked mixer, meter strip) and MixerV2.png (Mix view).
Evidence: planning/reports/fidelity/music-arrange*.png, music-mix*.png and the shots listed in planning/reports/FIX-UX-music-docked-mixer-and-meter-strip-review2.md. Previous review: planning/reports/UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip.md (verify that N1 and N2 are fixed, and re-check the earlier H/M items for regressions). If a needed shot is missing, take it with the existing check script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>` (mirage/light/hc; 1440x900 and 1366x768).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls on the same screen; look-alike buttons with different behaviour; control in the wrong priority tier; unclear labels/icons/tooltips; actions not in the command registry or missing shortcut/menu/Ctrl K access; next step not obvious; clutter vs wasted space; small-window (1366x768) usability; keyboard/focus. Builder deviations from the board are OK only if they are Flexible-tier and recorded with a reason; a deviation touching the Protected tier is high severity.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself. Also check the standing owner rules in planning/CURRENT-RULES.md (menu row File Edit View Media AI Tools Window Help; "Music Video" naming; AI button + estimate chip; honest UI; tokens/typography; no long hint lines).
2. Write planning/reports/UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip-review2.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity (high/medium/low as in the previous review). List MISSING items with their stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/3451yg1e-FIX-UX-music-docked-mixer-and-meter-strip-review3.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from 3451yg1c, Depends: UIREVIEW-FIX-UX-music-docked-mixer-and-meter-strip-review2) listing every difference with the board region to match and the done-when, plus a new review `3451yg1f-UIREVIEW-...` after it (copy this file's structure). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

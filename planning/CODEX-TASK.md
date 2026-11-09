## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) UIREVIEW-DAW-CARRY-5b report
Done: CP1, CP2, CP3 (verdict FAIL, 3 medium; fix task 3454b1a queued)
Next action: none — task done; runner promotes 3454b1a.
Failing: none
Files in progress (uncommitted): none (pre-existing dirty planning files left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-CARRY-5b
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: small
Depends: DAW-CARRY-5b
Owns: planning/reports/UIREVIEW-DAW-CARRY-5b.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screens: the Arrangement pop-out window, the docked "Detached" arrangement placeholder in Music Studio, the Inspector showing a note selected in the Piano roll pop-out, and the locked state after music pop-outs closed.
Targets: planning/designs/concept/MainV3.png (arrangement region, Inspector) and the existing pop-out conventions already signed for DAW-CARRY-5 (planning/reports/UIREVIEW-DAW-CARRY-5*.md).
Evidence: planning/app/shots/carry5-arrangement-popout.png, carry5-editor-arrangement-detached-1366.png, carry5-selection-editor-inspector-1366.png, carry5-selection-piano-popout.png, carry5-music-locked-1366.png, docs/help/music/images/arrangement-own-window.png and the report planning/reports/DAW-CARRY-5b.md (board table under CP2). Missing shots (themes Light/HC, 125/150 % scale, 1280x800 pop-out): take them with the existing scripts via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/carry5-arrangement-popout.mjs` (run `npm run build` first).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; priority tier; unclear labels/icons/tooltips; actions not in the command registry or missing shortcut/menu/Ctrl K access (window.popOutArrangement); next step not obvious (Dock back); clutter vs wasted space; 1366x768 usability; keyboard/focus. Builder deviations are OK only if Flexible-tier and recorded with a reason (record arm and file drop hidden in the pop-out by design: editor-only IPC; meters flat in pop-outs: CP6 decision).

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself. Check standing owner rules in planning/CURRENT-RULES.md (menu row; "Music Video" naming; honest UI: no control that does nothing; tokens/typography; taskbar-safe windows).
2. Write planning/reports/UIREVIEW-DAW-CARRY-5b.md: verdict PASS or FAIL, then table element | board | app | difference | severity (high/medium/low). List MISSING items with their stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/3454b1a-FIX-UX-DAW-CARRY-5b-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from DAW-CARRY-5b, Depends: UIREVIEW-DAW-CARRY-5b) listing every difference with the board region to match, the done-when (re-shoot + Read both images + compare), and a line that a new review `3454b1b-UIREVIEW-DAW-CARRY-5b-review2.md` must follow it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions
- Already decided in DAW-CARRY-5/5b (not findings): record arm, inputs, metronome, tuner, file drop are hidden in music pop-outs (editor-only IPC); level meters stay flat in pop-outs for 1.6.9 (help text says so); Music Video's combined lanes are not popped out.

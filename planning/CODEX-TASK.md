## STATE (updated 2026-11-09 by claude-opus)
Last commit: (this commit) UIREVIEW-DAW-CARRY-5c PASS
Done: 1, 2, 4 (PASS, no fix task needed for 3)
Next action: none — manager writes the SIGNOFF line.
Failing: none (carry5c-review-shots 18/19; the FAIL is a reviewer-strict low, P4)
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-CARRY-5c
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: small
Depends: DAW-CARRY-5c
Owns: planning/reports/UIREVIEW-DAW-CARRY-5c.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: the Music mixer pop-out window with its level meters now moving while the project plays (DAW-CARRY-5c CP4: strip peak/RMS/peak hold/clip and the Master meter, relayed from the main window). Nothing else in the pop-out's layout changed.
Targets: planning/designs/concept/MixerV2.png (strip meters, Master meter) and the pop-out conventions already signed for DAW-CARRY-5 (planning/reports/UIREVIEW-DAW-CARRY-5*.md).
Evidence: planning/app/shots/carry5c-mixer-popout-meters-playing.png, carry5c-editor-after-popout-closed.png, docs/help/music/images/mixer-own-window.png, the report planning/reports/DAW-CARRY-5c.md (CP4) and the help section docs/help/music/view-modes.md "The mixer in its own window". Missing shots (Light/HC themes, 125/150 % scale, 1280x800 pop-out while playing, the docked editor mixer playing at the same time for side-by-side meter parity): take them by extending/running `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/carry5c-popout-meters.mjs` (run `npm run build` first; a new carry5c*.mjs check script is fine, product code is not).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: pop-out meters read the same as the docked mixer's for the same audio (scale, colours, peak hold, clip latch); meters fall back to flat when playback stops; no stale lit meter after the pop-out is re-opened; honest UI (the help and the InfoTip say what the window shows); 1366x768 usability; keyboard/focus unchanged.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself. Check standing owner rules in planning/CURRENT-RULES.md (menu row; "Music Video" naming; honest UI; tokens/typography; taskbar-safe windows).
2. Write planning/reports/UIREVIEW-DAW-CARRY-5c.md: verdict PASS or FAIL, then table element | board | app | difference | severity (high/medium/low). List MISSING items with their stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/3454c1a-FIX-UX-DAW-CARRY-5c-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from DAW-CARRY-5c, Depends: UIREVIEW-DAW-CARRY-5c) listing every difference with the board region to match, the done-when (re-shoot + Read both images + compare), and a line that a new review `3454c1b-UIREVIEW-DAW-CARRY-5c-review2.md` must follow it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions
- Already decided in DAW-CARRY-5/5b/5c (not findings): record arm, inputs, metronome, tuner, file drop stay hidden in music pop-outs (editor-only IPC); the pop-out's meters come from a relay of the main window's meter reports (â‰¤ 30 Hz, never the input/microphone level, only while the window is visible; senior-engineer approved, report CP3); the Transport pop-out's own meter strip is not relayed (only the Music mixer asks); `audio:meters` itself never reaches pop-outs.

## STATE (updated 2026-11-09 by claude-opus)
Last commit: ea2eadce 1.6.9 DAW windows: FIX-UX-DAW-CARRY-5b-review done (review commit follows)
Done: CP1, CP2, CP4 (PASS, CP3 not triggered)
Next action: none — task done; manager writes SIGNOFF.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-CARRY-5b-review2
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: small
Depends: FIX-UX-DAW-CARRY-5b-review
Owns: planning/reports/UIREVIEW-DAW-CARRY-5b-review2.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline in test/ui/baselines, stable 1.2.0 paths

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this fix; review it strictly and independently. Screens: Music Studio editor lower panel (Clip tab Inspector, MIDI notes section) with a note selected in the Piano roll pop-out; Arrangement pop-out and its docked "shown in a separate window" placeholder.
Target: planning/designs/concept/MainV3.png (lower editor panel / Inspector region, arrangement region). Signed conventions: pop-out header (Undo/Redo/Dock back), docked Detached placeholder (planning/reports/UIREVIEW-DAW-CARRY-5-review3.md).
Previous review: planning/reports/UIREVIEW-DAW-CARRY-5b.md (FAIL: M1 Inspector inset, M2 selection below the fold at 1366x768, M3 missing theme/scale/1280x800 evidence). Builder report: planning/reports/FIX-UX-DAW-CARRY-5b-review.md.
Evidence: planning/app/shots/carry5b-fix-*.png (inspector-1366, inspector-top-1366, arrangement-popout-{mirage,light,hc,125,150,1280x800}, editor-detached-{mirage,light,hc,125,150}-1366), side-by-sides planning/reports/fidelity/FIX-UX-DAW-CARRY-5b-review-*.png. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/carry5b-fix-shots.mjs` (after `npm run build`).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; priority tier; unclear labels/icons/tooltips; command registry / Ctrl K access; next step obvious; clutter vs wasted space; 1366x768 usability; keyboard/focus. Builder deviations are OK only if Flexible-tier and recorded with a reason; a Protected-tier deviation is high.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot listed above yourself. Check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row, "Music Video" naming, AI button + estimate chip, honest UI, tokens/typography). Done when: each image is named in the report's "Images read" list.
2. Write planning/reports/UIREVIEW-DAW-CARRY-5b-review2.md: verdict PASS or FAIL, then a table element | board | app | difference | severity, a second UX table, and MISSING items with reasons. In particular judge: (a) M1 inset vs the tab row; (b) M2 â€” is the one-time scroll of the lower panel to the MIDI notes section acceptable (it hides the Inspector title/search until the user scrolls up) and is the header summary enough; (c) the Light-theme waveform ink change. Done when: the report exists with both tables and a verdict.
3. If any high or medium difference: write ONE fix task `planning/queue/3454b1c-FIX-UX-DAW-CARRY-5b-review2.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns copied from FIX-UX-DAW-CARRY-5b-review, Depends: UIREVIEW-DAW-CARRY-5b-review2) listing every difference with the board region to match and the done-when (re-shoot + Read both images + compare), plus a line that a new review `3454b1d-UIREVIEW-DAW-CARRY-5b-review3.md` must follow it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f), subject ends with `(<agent>)`.

## Manager decisions (already made, not findings)
- Record arm, inputs, metronome, tuner, file drop stay hidden in music pop-outs (editor-only IPC).
- Level meters stay flat in pop-outs for 1.6.9.
- Music Video combined lanes are not popped out; section ribbon appears only when the song has sections.
- Per-panel Dock back command (only window.dockAll) stays out of scope.
- Builder decisions in FIX-UX-DAW-CARRY-5b-review (see its report): F11 placeholder wording comes from the shared InspectorShell (outside the fix's Owns) and stays; X6 "Show window" button not added (no existing bring-to-front command to reuse); the editor at 150 % on a 1366x768 window wraps the transport counter and lower tabs â€” an app-wide scale issue, not part of this pop-out work.

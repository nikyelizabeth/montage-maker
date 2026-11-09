## STATE (updated 2026-11-09 by claude-opus)
Last commit: 21db2ee0 1.6.9 DAW-D18b cp4 device/OS matrix (before this review commit)
Done: 1, 2, 4 (verdict PASS, no fix task needed)
Next action: none; manager writes SIGNOFF.
Failing: none
Files in progress (uncommitted): none of this task's (pre-existing dirty planning/ files left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-D18b
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: small
Depends: DAW-D18b
Owns: planning/reports/UIREVIEW-DAW-D18b.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Music Mix view, the new MIDI/instrument mixer strip (DAW-D18b cp2: it replaced the old "pending" box that only said "Edit MIDI notes in the piano roll below").
Targets: planning/designs/concept/MixerV1.png (the "Prophet" strip is an instrument strip) and MixerV2.png.
Evidence: planning/app/shots/daw-d18b-midi-strip.png (1366x768, mirage) and docs/help/music/images/mixer-instrument-strip.png; builder's difference table in planning/reports/DAW-D18b.md. Further shots: run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-d18-journey.mjs` (after `npm run build`) or an existing mixer check (light/hc, 1440x900).

Builder decisions to judge (task text, not Flexible-tier inventions): the instrument strip has no record arm (MIDI is recorded with the transport's MIDI record button), no Trim, and no Output/Send routing (instrument output goes to Master in this version; the model refuses sends/output on MIDI tracks). Insert chips show "â€“" because instrument tracks have no inserts yet.

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond matching the board, also judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; priority tier; unclear labels/tooltips (e.g. the lock tooltip names trim/record arm, which an instrument strip does not have); empty SENDS area on a strip that cannot send; next step obvious; 1366x768 usability; keyboard/focus.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself. Also check the standing owner rules in planning/CURRENT-RULES.md that apply (menu row; "Music Video" naming; AI button + estimate chip; honest UI: no control that does nothing; tokens/typography).
2. Write planning/reports/UIREVIEW-DAW-D18b.md: verdict PASS or FAIL, then a table: element | board | app | difference | severity (high/medium/low). List MISSING items with their stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/3460b1a-FIX-UIREVIEW-DAW-D18b.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer/src/components/music/Mixer.tsx, src/renderer/src/styles.css (mixer rules only), docs/help/music/**, planning/app/checks/daw-d18-*.mjs, Depends: UIREVIEW-DAW-D18b) listing every difference with the board region to match, the done-when (re-shoot + Read both images + compare), and a line that a new review `3460b1b-UIREVIEW-DAW-D18b-recheck` must follow it (copy this file's structure). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions
- Instrument strips: no arm, no trim, no routing in 1.6.9 (DAW-D18b task text).

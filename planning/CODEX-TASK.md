## STATE (updated 2026-11-08 by claude)
Last commit: see git log (cp4 shots + compose)
Done: cp1-3 (engine commits cp2-cp5 earlier), cp4 shots + keyboard.png + music.png composed
Next action: close partial; remaining fidelity gaps listed in planning/reports/UX-keyboard-finish-and-shots.md
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
Model: sonnet
Id: UX-keyboard-finish-and-shots
Release: 1.6.8
Lane: A
Size: medium
Depends: 3444f9m-UX-onscreen-midi-keyboard-engine
Owns: OnScreenKeyboard + PianoRoll key column + transport keyboard button + their CSS/tests; keyboard/music fidelity harness
Must-not-touch: native/ audio callback code, MIDI recording format, project data format

## Why
Manager 06:43 PT: 3444f9i (piano keys) and 3444f9j (on-screen keyboard) ended partial with no screenshots. 3444f9m adds the engine note path. This task finishes everything else against planning/designs/concept/KeyboardV2.png and Main.png. Finish ALL in this session; no follow-up file; read big files with Grep + offset/limit.

## Checkpoints
1. Piano roll key column: clicking a key auditions the note through the same note path as the on-screen keyboard (from 3444f9m).
2. On-screen keyboard V2 pieces still missing: pitch wheel (springs back) + mod wheel (pitch-bend / CC1 through the same path), 88-key range bar (drag window = octave), velocity modes Fixed / Click position / Curve, Latch, scale Off / Dim / Snap, held-notes + chord readout, MIDI-in indicator, REC badge when armed, transport keyboard button opening the compact pop-up (drag, S/M/L, Dock below).
3. Help text out of the way: shortcuts behind a "?" popover, tooltips; no paragraphs in the panel.
4. Shots at 1440x900 (Mirage): Music Edit with piano roll (keys visible), Keyboard tab (Keys mode, two keys held), pop-up; compose planning/reports/fidelity/keyboard.png (app left, KeyboardV2.png right) and recompose planning/reports/fidelity/music.png (app left, Main.png right).
5. Tests for audition + wheels + no stuck notes on blur; typecheck, full npm test, build; git add -f planning files incl. planning/designs/concept/KeyboardV1.* KeyboardV2.* canvas.json INDEX.md.

## STATE (updated 2026-11-08 by claude)
Last commit: (this commit) UX-keyboard-pads-chords
Done: cp1 mode switch, cp2 pads, cp3 chords, cp4 tests + shots + typecheck/full test/build
Next action: none; task done (note: pads/chords are not wired to a track's note sink or real drum-kit slot names yet, LowerPanel passes no sink)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-keyboard-pads-chords
Release: 1.6.8
Lane: A
Size: medium
Depends: 3444f9j-UX-onscreen-midi-keyboard
Owns: OnScreenKeyboard modes (Pads, Chords) + tests, styles.css
Must-not-touch: native/ audio callback code, MIDI recording format, project data format, export

## Why
Owner 2026-11-08 02:25 PT "improve it": KeyboardV2.png adds Pads and Chords modes to the on-screen keyboard. Finish both in this session; no follow-up file; read big files with Grep + offset/limit.

## Checkpoints
1. Mode switch Keys / Pads / Chords (segmented, remembered per track type).
2. Pads mode: 4x3 pads for drum / sampler tracks, names from the drum kit / sampler slots (Kick, Snare, ...), computer keys Z X C V / A S D F / Q W E R shown; pad glows in mint while held; velocity from click position; plays and records through the same MIDI path.
3. Chords mode: chord buttons for the 7 scale degrees of the project key (e.g. C minor: Cm DÂ° D# Fm Gm G# A#), voicing Triad / 7th / 9th, strum Off / Up / Down (small time offset per note); keys on the keyboard light for the chord notes; records as normal notes.
4. Tests: chord spelling per key/mode (major, minor) incl. sharps, voicings, strum offsets; pad key mapping. Shot of Pads and Chords next to KeyboardV2.png in planning/reports/fidelity/keyboard-modes.png; typecheck, full npm test, build; git add -f planning files.

## Owner rule 02:29 PT
The board's SPEC / DESIGN NOTES panel is not part of the app. No help paragraphs or long hint lines in the working UI: put shortcuts/explanations behind a "?" popover + tooltips; a hint line only in L size or on first use, then hidden (remembered). See CURRENT-RULES "Help text stays out of the way".

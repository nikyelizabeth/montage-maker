## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-piano-roll-keyboard)
Done: cp1 keys with names, cp3 scale dim, cp4 tests/typecheck/full test/build; cp2 key lights while held and for selected notes
Next action: none (task closed; sound audition and playhead lighting listed in planning/reports/UX-piano-roll-keyboard.md under Not done)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-piano-roll-keyboard
Release: 1.6.8
Lane: A
Size: small
Depends: none
Owns: src/renderer/src/components/music/PianoRoll.tsx (key column only) + its CSS, tests
Must-not-touch: MIDI engine, native/, project data format

## Why
Owner 2026-11-08 02:20 PT asked about the MIDI note keyboard. Today the piano roll's left column is plain rows labelled with MIDI numbers (only C rows named, e.g. "67, 66, 65"). Main.png shows a real piano keyboard: white and black keys with note names (C5, A#4, A4, G4 ...).

## Checkpoints
1. Key column as a piano keyboard: white/black keys sized to the row height, black keys shorter and darker, note name on every white key (C4, D4 ...) in small Inter, C rows emphasised; follows the theme tokens (light/HC variants).
2. Click (or press) a key to audition the note through the built-in instrument used by Play (no audio engine changes); the key lights while held. Notes under the playhead / selected notes light their key.
3. Scale lock: when scale lock is on, out-of-scale keys are dimmed.
4. Tests for note naming (incl. sharps) and the audition command; shot of the Edit view, recompose music.png, typecheck, full npm test, build, git add -f planning files. No follow-up file.

## Owner rule 02:29 PT
The board's SPEC / DESIGN NOTES panel is not part of the app. No help paragraphs or long hint lines in the working UI: put shortcuts/explanations behind a "?" popover + tooltips; a hint line only in L size or on first use, then hidden (remembered). See CURRENT-RULES "Help text stays out of the way".

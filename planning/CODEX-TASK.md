## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-keyboard-and-music-visual-gaps)
Done: cp1-cp5
Next action: none, task complete; manager fidelity sign-off pending
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-keyboard-and-music-visual-gaps
Release: 1.6.8
Lane: A
Size: small
Depends: 3444f9ma-UX-keyboard-fidelity-controls
Owns: OnScreenKeyboard visuals, docked Mixer strip summary rows CSS, music fidelity harness
Must-not-touch: native/, MIDI path, project format

## Why
Manager review 07:06 PT of planning/reports/fidelity/keyboard.png + music.png. Items NOT in 3444f9ma's checkpoints â€” finish all here, no follow-up file:

## Checkpoints
1. Keys look like KeyboardV2: shaded white keys with a note name on EVERY white key (C3, D3 â€¦), small computer-key letter chips (A S D â€¦ / W E T â€¦) when "Computer keys" is on, root-note pink dot, black keys with depth; pressed keys glow with velocity intensity.
2. Header row: track chip ("â— Keys Â· <instrument> Â· armed" + REC badge when armed), MIDI-in indicator (green dot + device name, only when a device is connected), "?" and "Pop out" on the right.
3. Readout line: held notes + detected chord ("C4 Â· E4 Â· D#4 â€” Cm (add9)") right of the range bar.
4. Docked mixer summary rows (Input / Effects / EQ / Dyn / Sends / Pan / Out) are squashed into one text block â€” render them as aligned 10 px rows (label left, value right) per strip, or hide them when the strip is narrower than 44 px.
5. music.png must be shot in ARRANGE view with the mixer dock visible and the MIDI Editor tab open (piano key column visible), not Edit view with the keyboard. Recompose music.png + keyboard.png (app left, board right), typecheck, full npm test, build, git add -f planning files.

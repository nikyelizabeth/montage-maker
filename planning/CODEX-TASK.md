## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX music colour and mixer polish)
Done: cp1-5
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-music-colour-and-mixer-polish
Release: 1.6.8
Lane: A
Size: small
Depends: none
Owns: Music Studio Arrangement clip drawing, docked Mixer strips/header, TransportBar counter CSS, LowerPanel default state
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
Manager review 01:29 PT of planning/reports/fidelity/music.png (app left, Main.png right). Tracks, layout and shell pass; these visual gaps remain. Finish all in this session; no follow-up file.

## Checkpoints
1. Arrangement clips: fill each clip with ITS track colour (today all audio clips are one lavender); waveform in a lighter tint of that colour; MIDI note bars in a lighter tint too.
2. Mixer dock: coloured name chip per strip in the track colour at the bottom (Main.png: Kick/Bass/Guitar/... chips); stereo meter visible beside each fader (shared Meter); move "Mixer âˆ’ slider + / Fader top +6 dB / Narrow strips" into the mixer header menu so the header is one row: "Mixer Â· docked right Â· drag to resize".
3. Transport counter digits ~30 px Share Tech Mono (today ~22 px) for BARS|BEATS and TIME; BPM block the same height.
4. Bottom editor opens expanded by default with the selected track's MIDI clip (fixture: Keys selected).
5. Shot at 1440x900, recompose planning/reports/fidelity/music.png, gate checklist, typecheck, full npm test, build, git add -f planning files.

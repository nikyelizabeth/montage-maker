## STATE (updated 2026-11-08 by claude)
Last commit: (this commit) UX-onscreen-midi-keyboard partial
Done: cp1 (component + Keyboard tab, 3 octaves), cp2 (mouse glissando, computer keys, Z/X C/V Tab, typing guard), cp4 pure-logic tests, palette commands music.showKeyboard / music.toggleComputerKeys (registry, inventory, command map)
Next action: add a renderer-to-engine note path (needs senior-engineer design: new IPC surface; today only test-only audio:midi:debugInput exists, native audio code is must-not-touch), then wheels/range bar/latch/scale/chord readout, transport pop-up, help page + shot.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-onscreen-midi-keyboard
Release: 1.6.8
Lane: A
Size: medium
Depends: 3444f9i-UX-piano-roll-keyboard (reuse its key drawing + audition)
Owns: new src/renderer/src/components/music/OnScreenKeyboard.tsx (+ test), LowerPanel tab registration, transport keyboard button, styles.css; renderer side of note input only
Must-not-touch: native/ audio callback code, MIDI recording format, project data format, export

## Why
Owner 2026-11-08 02:22 PT: add an on-screen MIDI keyboard you can play with the mouse and the computer keys (for when no MIDI keyboard is plugged in) in 1.6.8. Board: planning/designs/concept/KeyboardV2.png (+ .dc.html) â€” owner asked to improve V1 at 02:25 PT; V2 is the target. Pads + Chords modes are in 3444f9k; this task does the Keys mode, wheels, range bar and pop-up.

## Checkpoints
0. V2 additions: pitch wheel (springs back) + mod wheel on the left sending pitch-bend / CC1; 88-key range bar above the keys (drag the window to change octave); velocity modes Fixed / Click position / Curve; Latch; scale Off / Dim / Snap; readout of held notes + detected chord; MIDI-in device indicator; REC badge when the track is armed; pop-up is draggable with S/M/L sizes.
1. Shared OnScreenKeyboard component (white/black keys with note names, studio-accent glow on pressed keys, scale-lock dimming), used in a new Music bottom-editor tab "Keyboard" (3 octaves) and in a compact pop-up from a transport keyboard button (2 octaves, "Dock below").
2. Input: mouse/touch click + drag glissando, velocity from vertical position; computer keys A S D F G H J K L ; ' = white, W E T Y U O P = black, Z/X octave, C/V velocity, Tab sustain/Hold; disabled while a text field has focus; shown on the keys as small labels when "Computer keys" is on.
3. Sends note-on/off into the SAME path hardware MIDI uses (selected instrument track); when the track is armed and recording, notes are recorded like hardware MIDI. Incoming hardware MIDI notes light the same keys. Octave/velocity/sustain/computer-keys settings persist per profile.
4. Tests: key mapping (incl. octave shift), no notes while typing in inputs, note-on/off pairing on blur (no stuck notes), recording path uses the existing MIDI input API. uiReachability passes; command palette entries "Show keyboard", "Toggle computer keys".
5. Help page section + screenshot; shot of the Keyboard tab next to KeyboardV2.png in planning/reports/fidelity/keyboard.png; typecheck, full npm test, build. `git add -f planning/designs/concept/KeyboardV1.* planning/designs/concept/KeyboardV2.* planning/designs/concept/canvas.json planning/designs/concept/INDEX.md planning/roadmap/FIDELITY-GATE.md` and other planning files. No follow-up file.

## Owner rule 02:29 PT
The board's SPEC / DESIGN NOTES panel is not part of the app. No help paragraphs or long hint lines in the working UI: put shortcuts/explanations behind a "?" popover + tooltips; a hint line only in L size or on first use, then hidden (remembered). See CURRENT-RULES "Help text stays out of the way".

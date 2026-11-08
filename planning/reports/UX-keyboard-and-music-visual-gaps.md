# UX-keyboard-and-music-visual-gaps
Agent: Claude
Result: done

Touched: `components/music/OnScreenKeyboard.tsx`, `components/music/LowerPanel.tsx` (props only), `components/music/pianoRoll.css`, `styles.css` (docked mixer rows), `planning/app/checks/ux-screen-keyboard-shot.mjs`.

## What
- cp1 Keys: note name on every white key, computer-key letter chips (only with Computer keys on), pink root dot (key root from the Key setting), shaded white keys and black keys with depth, lit keys glow scaled by the current velocity setting (the HeldNotes pairing keeps no per-key velocity, so the glow follows the Vel slider, not each hardware note).
- cp2 Header row: "Keys · <first track name> [· armed]" chip, REC badge when armed, MIDI-in dot (device name shown when a name is passed; LowerPanel has none yet so it reads "MIDI in"), "Pop out" (docked only) and "?" on the right.
- cp3 Readout beside the range bar: held notes joined with " · " and "— <chord>".
- cp4 Docked mixer rows: 12 px aligned rows (label left, value right); hidden when the strip content is under 44 px (container query). The default 44 px strip therefore shows no rows; widening strips shows them. A later rule block (styles.css ~line 699) had been overriding my first attempt, so I changed that block.
- cp5 music.png now shot in Arrange view, mixer dock visible, MIDI Editor tab open. Shot script window 1440x1100 so the keys are not clipped.

## Evidence
- typecheck clean; `npm run build` ok.
- keyboardProfilePrefs + keyboardExtras + onScreenKeyboard: 10 pass, 0 fail. dawReadability 2/2 (first full run failed it on my 9/10 px fonts; fixed with `--font-xs`).
- Full `npm test`: tests 2903, pass 2902, fail 0.
- Harness ux-screen-keyboard-shot.mjs: 4/4 passed.
- Shots: planning/app/shots/ux-screen-keyboard-keys-tab.png, ux-screen-music-arrange-editor.png; composed planning/reports/fidelity/keyboard.png (board KeyboardV2) and music.png (board Main.png).

## Not done / notes
- MIDI device name is not plumbed from the audio engine; badge shows "MIDI in".
- Track chip uses the first track's name, not the armed track (no armed-track state is exposed to LowerPanel).
- Fidelity sign-off is the manager's.

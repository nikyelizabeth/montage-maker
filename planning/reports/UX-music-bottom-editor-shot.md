# UX-music-bottom-editor-shot
Agent: Claude
Result: partial

## What
- New harness check `planning/app/checks/ux-music-bottom-editor-shot.mjs` (creates a MIDI clip, adds notes, shoots Music > Edit at 1440x900): `PASS edit with clip {"notes":6,"keys":15,"vel":6}`.
- Fix: the long piano toolbar row now collapses. Kept inline: New MIDI clip, Clip, Add note, Delete notes, Zoom. Moved into a `piano-more` More disclosure: remove empty MIDI track, instrument picker, freeze, sampler, transform, scale/chords, delete clip (PianoRoll.tsx, pianoRoll.css). Nothing removed.
- Screenshot: planning/reports/fidelity/music-bottom-editor.png (tab bar MIDI Editor / Drum Rack / Clip / Song, context text on the right, piano keys, track-coloured note).

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/uiReachability.test.ts test/pianoRoll.test.ts test/lowerPanel.test.ts`: tests 14, pass 14, fail 0.
- `npm run build`: ok.

## Not done
- Velocity lane is clipped below the status bar (lower panel taller than the visible area): follow-up planning/queue/3444d7c-UX-music-bottom-editor-fit.md.
- music.png side-by-side not recomposed (no image-compose tool available unattended); recorded in FIDELITY-GATE.md as `[~]`.

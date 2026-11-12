# DAW-keyboard-pads-chords-sound

Agent: Claude
Result: done

## Finding
No wiring change was needed. The 1.6.8 release note ("pads and chord buttons are shown, but their sound is not wired yet") is stale. Commit 2e8012d2 (UX-keyboard-pads-chords) already wired them in `src/renderer/src/components/music/OnScreenKeyboard.tsx`:
- Pads: `held.press/release('pad:i', padPitch(i), velocityAt('position', ...))`, same `HeldNotes` and `sink` as the keys. Blur releases all.
- Chords: `playChord` presses `chord:<src>:<pitch>` through `held`, with `strumOffsets` timers (cleared by `stopChord`, blur and unmount).
- `LowerPanel.tsx` passes the sink that calls `window.api.audio.midi.screenNote`, the same validated path as the keys. Video-only projects get `sink = null` (no audio service).
- Scale lock / key: chords use `diatonicChords(mp.keyRoot, mp.keyMode, mp.voicing)` from the keyboard panel state.

## Checkpoints
1. Pads 4x3 note events: covered by `test/keyboardModes.test.ts` (pad key map, pad names) plus the new in-app check. Keyboard focus is deliberately `tabIndex=-1` on instrument buttons; computer keys QWER/ASDF/ZXCV play pads.
2. Chords: spelling, voicings, strum offsets, release by prefix tested in `test/keyboardModes.test.ts`.
3. New check `planning/app/checks/daw-keyboard-pads-chords-record.mjs`.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/keyboardModes.test.ts`: tests 8, pass 8, fail 0.
- `npm run build`: succeeded.
- `hw.ps1 check daw-keyboard-pads-chords-record.mjs`: 9/9 passed. Includes "take holds pad note + chord notes (>= 4)" with `{"total":4}` (1 pad note + 3 triad notes recorded into a new clip on an armed MIDI track). Screenshot: planning/app/shots/daw-keyboard-pads-chords-record.png.
- No source files changed, so typecheck, full `npm test` and `npm run test:native` were not re-run (not claimed).

## Not done / deviations
- Side-by-side against KeyboardV2.png (`fidelity:compose`) not redone: no UI change in this task; the layout was signed off in the 1.6.8 UX tasks.
- The 1.6.8 release-notes wording should be corrected by whoever owns the docs/whats-new text (proposal only).
- The check asserts note count, not exact pitches (the DOM only exposes the total); pitch correctness is covered by the unit tests.

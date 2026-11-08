# UX-onscreen-midi-keyboard
Agent: claude
Result: partial

## Done
- `src/shared/music/onScreenKeyboard.ts`: computer-key map (A S D F G H J K L ; ' / W E T Y U O P), octave Z/X, velocity C/V, velocity modes, prefs parsing, typing-target guard, `HeldNotes` (paired note-on/off, releaseAll on blur/unmount).
- `OnScreenKeyboard.tsx`: keys with glissando, lit keys, octave/velocity/mode/Hold/Computer keys controls, "?" popover for shortcuts. Prefs persisted in localStorage (not per profile yet).
- New lower-panel tab "Keyboard" (`LOWER_TABS` + `LowerPanel.tsx`), CSS in `pianoRoll.css`.
- Tests `test/onScreenKeyboard.test.ts` 4/4; `lowerPanel` and `uiReachability` pass (11/11 total run). `npm run typecheck` clean. Full npm test / build not run (partial).

## Not done
- Live sound and recording: there is no renderer-to-engine note-input API (only test-only `audio:midi:debugInput`); the component takes a `sink` prop but none is wired. Needs a senior-engineer design for a new IPC surface (native/ is must-not-touch). Incoming hardware MIDI lighting keys depends on the same.
- Pitch/mod wheels, 88-key range bar, Latch, scale Dim/Snap, chord readout, MIDI-in/REC indicators, draggable S/M/L pop-up, transport button.
- Command palette "Show keyboard"/"Toggle computer keys", help page, screenshot and fidelity shot, per-profile persistence.
- No follow-up queue file created (task text: "No follow-up file"); CODEX-TASK stays `ready`.

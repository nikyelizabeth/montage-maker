# LP-soundboard-padsd
Agent: Claude
Result: done

## What
Checkpoints 1-3 landed in 05d57aa21 (facade player + profileId, main MIDI tap, session/duck binding).
The runner autocheck then failed `lint:boundaries` (ratchet: SoundboardPanel.tsx called `window.api` in a view).
Fix: the MIDI subscription moved into the model-layer hook `src/renderer/src/store/useSoundboardMidi.ts`; the panel calls the hook.

## Checks (real output)
- `npm run lint:boundaries`: "UI layers: 402 allowlisted-or-new hits in 85 file/rule entries; ratchet ok."
- `npm run typecheck`: clean.
- UI gate (qaUi, shortcutSnapshot, automation*, uiSecurity*) + live-soundboard*: 136 tests, 136 pass, 0 fail.
- Harness paused (NO-APP-HARNESS); no app screenshots.

## Manager: delete
- `src/renderer/src/components/live/useSoundboardMidi.ts` (now an empty stub; agents cannot delete or move files).

## Notes
Lights stay a stub; Stream Deck out; replay/duck apply are no-ops in Live without a mixer, as before.

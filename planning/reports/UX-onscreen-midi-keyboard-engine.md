# UX-onscreen-midi-keyboard-engine

Agent: claude
Result: partial

## What
Checkpoints 1-5 of the on-screen keyboard engine task. A renderer-to-engine note path (`audio:midi:screenNote`, fixed virtual device `mm-screen-keyboard`) feeds the same queue as hardware MIDI, so armed-track recording records on-screen notes. Hardware MIDI lights the same keys. Pitch/mod wheels, range bar, Latch, scale Off/Dim/Snap, chord readout, MIDI-in and REC badges, transport button and S/M/L pop-up with Dock below are in. Help page `docs/help/music/on-screen-keyboard.md` (linked from docs/help/README.md) with two real harness screenshots.

Checkpoint 5 also fixed a `test/ui/qaUi.test.ts` control-allowlist failure: the pop-up header used 3 raw buttons in LowerPanel.tsx; now the shared `Button` / `IconButton`. The allowlist was not raised.

## Evidence
- typecheck clean.
- Full `npm test` (junit run): 2902 testcases, 0 failures (an earlier run's only failure was the raw-controls allowlist above; `test/ui/qaUi.test.ts` now 6/6).
- `test:native`: 54 pass, 0 fail.
- `npm run build` ok.
- Harness `ux-screen-keyboard-record` 7/7 (cp2b); `ux-screen-keyboard-shot` 2/2.
- Screenshots: planning/app/shots/ux-screen-keyboard-keys-tab.png, ux-screen-keyboard-popup.png (copies in docs/help/music/images/).

## Not done
- `planning/reports/fidelity/keyboard.png` beside KeyboardV2.png: no side-by-side composite made (file copy commands are refused in unattended mode, and help:shot only writes under docs/help). Source shot: planning/app/shots/ux-screen-keyboard-popup.png.
- Manager decision "settings (octave, velocity mode, hold, computer keys) move from localStorage to per-profile prefs" was not implemented.
- Hardware light-up not tried with a physical controller.
- Pop-up drag/clamping to workArea and S/M/L sizing checked only by screenshot, no dedicated harness check.

## Follow-ups
None queued (no Manager stop section; remaining items above are small: fidelity composite, per-profile prefs).

# FIX-instrument-discoverability-shots
Agent: claude
Result: done

## What
- `planning/app/checks/instrument-button-shots.mjs`: opens Music > Arrange, adds "MIDI / Instrument track" and "Drum / Pads track" through the toolbar Add track menu, collapses the lower panel, scrolls the new tracks into view, shoots the headers, opens the Instrument dialog and shoots it, closes it via the Close button. Mirage + Light, 1920x1080 + 1366x768.
- `test/trackInstrumentButtonDom.test.tsx` (jsdom): clicking the header button opens the picker dialog; choosing a preset gives exactly the section `applyMusicCommand(setInstrument)` gives, with undo label `commandLabel(setInstrument)`, one undo step, and one undo restores it. Drum header button dispatches `mm-open-lower` `drums` and opens no dialog. Note: the picker is the same `InstrumentPicker` component and `setInstrument` command the Piano Roll uses; there is no separate instrument entry in the ⋯ menu, so "same command" is verified against the model command.
- No product code changed.

## Checks (real output)
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `node --import ./test/ts-hooks.mjs --test test/trackInstrumentButtonDom.test.tsx test/trackInstrumentButton.test.tsx`: tests 5, pass 5, fail 0.
- Harness (`hw.ps1 check planning/app/checks/instrument-button-shots.mjs`): 18 PASS, 0 FAIL (both sizes: both buttons rendered 97x24, both in view, popover has search + select + "Sampler / zones", not clipped, closes).

## Shots (planning/app/shots/)
`instrument-button-headers-{mirage,light}-{1920x1080,1366x768}.png`, `instrument-button-popover-{mirage,light}-{1920x1080,1366x768}.png`. I read the 1366 Mirage/Light headers, the 1920 Mirage/Light popover and 1366 Light popover.

| Criterion | Result |
|---|---|
| Instrument button visible on instrument track with sound name | Yes: "Keys" on MIDI 1 |
| Drum track button visible | Yes: "Drum Rack" on Drums |
| Track names not truncated worse | "MIDI 1", "Drums" fully shown, no change to the name row |
| Popover: search, presets, Sampler/zones; not clipped at 1366 | Yes: Find instrument, Instrument select, "Sampler / zones" > Sampler; fully inside the window |

## Observations (not fixed, low)
- The header button is a ghost button, so it reads as plain text ("Keys") on the second header line; discoverable but low affordance. A visible border/chevron is a possible later polish.
- In the dialog, "Find instrument" input and "Instrument" label sit tight together (no gap). Cosmetic; lives in `InstrumentPicker`.
- At 1366x768 with the lower panel open the track list is only ~1 row tall (existing layout, unrelated); the shots collapse the lower panel.
- The dialog is a modal "Instrument: <track>", not a popover anchored to the button.

## Not run
- Full `npm test` and qa:ui gate: no product/UI code changed (test + harness check only).

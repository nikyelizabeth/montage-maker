# DAW-D16 report
Agent: Claude
Result: partial

## Audit
Already present before this session: `planInstrumentBounce` (src/shared/music/instrumentBounce.ts), `derivedCommands` batch (one undo step), main-side derive (encrypted for protected profiles, cancel test in test/derivedAudio.test.ts), `InstrumentFreeze` buttons (Freeze track / Bounce to audio).
Missing: a persisted frozen link, Unfreeze, a frozen indicator.

## Done
- `MusicTrack.frozen?: { audioTrackId, clipId }` and command `setFrozen` (src/shared/music/model.ts); instrument-type tracks only; unknown keys still preserved.
- Freeze batch now ends with `setFrozen`; `unfreezeCommands` (src/shared/music/derivedAudio.ts) removes the stand-in audio track, clears the mark, unmutes: one batch, one undo step.
- A frozen track cannot be frozen/bounced again (instrumentBounce.ts).
- UI: InstrumentFreeze shows a "Frozen" badge and an Unfreeze button for a frozen track.
- Test: freeze then unfreeze gives tracks and MIDI deep-equal to the original section (test/instrumentBounce.test.ts).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/instrumentBounce.test.ts`: 5 pass, 0 fail.
- derivedAudio, derivedAudioSweep, musicModel tests: 25 pass, 0 fail.
- `npm run typecheck`: clean.
- Full npm test / build / native tests / harness screenshots: NOT run this session.

## Not done (follow-up DAW-D16c, planning/queue/3452a-...)
MixerV2 frozen badge + harness screenshot, real native engine fixture, ENOSPC/crash atomicity test, help page, inventory/MAP refresh. Stems tab belongs to D17.

Deviation: the source of the frozen audio stays in `sources` after Unfreeze until the derived-audio sweep.

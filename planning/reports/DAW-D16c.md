# DAW-D16c: Frozen badge in the Mixer, real-engine freeze fixture, derive atomicity

Agent: Claude
Result: done

## Journey status
Music Studio freeze journey: Freeze track -> Frozen badge + Unfreeze on the piano roll AND the Mixer strip -> save/reopen -> Unfreeze restores the exact pre-freeze section. No journey regressed.

## What / why
- cp1: `FrozenControl` in `src/renderer/src/components/music/Mixer.tsx` shows a "Frozen" badge and an Unfreeze button (reusing `unfreezeCommands`, one undo step) on the instrument track's strip (instrument tracks render as the "saved track" placeholder strip in this Mixer; the control is also on regular strips for completeness). Shared `Button` used (qa:ui raw-control allowlist). `InstrumentFreeze.tsx` (D16 cp1) also moved its Unfreeze to the shared `Button` (it tripped `test/ui/qaUi.test.ts`).
- cp2: `test/native/audioRenderNative.test.ts` "D16c": real native offline instrument render of a MIDI track, non-silent WAV with the planned length, Freeze commands, JSON save/reopen through `readMusic`, `unfreezeCommands`; tracks and MIDI deep-equal the pre-freeze section. `audioRenderNative.test.ts` added to `npm run test:native`.
- cp3: `test/derivedAudio.test.ts` "instrument freeze: ENOSPC and an engine crash...": spaceProblem refusal and an engine crash (service throws / answers ok:false mid-render), plain and encrypted destinations: nothing left in the folder, section untouched.
- cp4: help section "Frozen tracks and Unfreeze" in `docs/help/music/instruments.md` with real screenshot `docs/help/music/images/instrument-frozen-mixer.png`; `docs/MAP.md` regenerated.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/derivedAudio.test.ts`: 7 pass, 0 fail.
- `planning/hw.ps1 test-native`: 68 tests, 68 pass, 0 fail (the first run had the D16c test failing on my fixture, fixed, and one real-device unplug test (`native service: backends, devices...`, "replug resumed without a restart") failing; it passed on the re-run with the same code: device-dependent flake, not related to this change).
- Full suite (dot reporter): one failure, `test/ui/qaUi.test.ts` raw-control allowlist (InstrumentFreeze 3 vs 2, then Mixer 29 vs 28); fixed with the shared `Button`; `qaUi.test.ts` 6/6 pass afterwards. Other tests pass. `npm run build` ok. `npm run docs:map:check` current. `test/help.test.ts` 6/6.
- Harness `planning/app/checks/daw-frozen-mixer.mjs`: 5/5 passed (after final build). Screenshot `planning/app/shots/daw-frozen-mixer-1280x800.png`.

## Not done / notes
- Unfreeze is a per-strip control like the piano-roll one, so it is not in the Ctrl K / toolbar registry or the generated UI-FEATURE-INVENTORY (that file lists only registry items); not registered there.
- The full `npm test` was not re-run after the two `Button` swaps; qaUi.test.ts, typecheck, build and the harness were.
- Export Stems belongs to DAW-D17.

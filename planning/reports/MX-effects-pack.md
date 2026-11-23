# MX-effects-pack — report

Agent: Claude
Result: done (native DSP + TS tables + wire/protocol + chip labels; harness paused; editor controls generated from the parameter tables)

## What / why
Five missing creative inserts (MS-1) now exist as built-in inserts with ids 20..24, and the existing delay / chorus / flanger sync and ping-pong were verified to be real native parameters.

| id | type | native layout (CreativeFx.h) |
|----|------|------------------------------|
| 20 | `phaser` | rate, depth, centre, stages (2..12 even), feedback, spread, sync, note — wet only, all-pass cascade |
| 21 | `autoFilter` | mode LP/BP/HP, freq, depth, Q, rate, spread, sync, note, source LFO/envelope, follower release — TPT state-variable filter |
| 22 | `transient` | attack dB, sustain dB, detector speed, output — level independent; 0/0/0 = bit-exact passthrough |
| 23 | `imager` | low/mid/high width %, crossover 1/2, output — LR4 crossovers + all-pass compensation, mid/side per band |
| 24 | `crusher` | bits, sample-rate reduction factor, drive, smoothing low-pass, output; 24 bits / 1x / 20 kHz = off |

No latency, no heavy buffer, no allocation/lock/I/O on the audio thread (`test/effectsPack.test.ts` greps the header). LFO phase 0 at reset; every processor is sample-sequential so output is bit-identical for any block size.

## Touched modules
`native/audio-service/src/CreativeFx.h` (new), `Dsp.h` (enum, `kTypeCount` 20→25, defaults, switch, reset, member), `Main.cpp` (protocol 43→44), `src/shared/audioInserts.ts` (types, ids, param tables, default mix), `audioGraph.ts` (`MAX_INSERT_KIND` 24, `TEMPO_SYNC_PARAM` 20/21 → param 6), `audioProtocol.ts` (`CREATIVE_FX_PROTOCOL` 44, field-level gate for kinds ≥ 20 only), `mixerView.ts` / `insertChainPresets.ts` (chip names), `insertEditorModel.ts` (names), `InsertEditor.tsx` / `FxVisual.tsx` (synced-rate handling for the two new LFO types). The editor draws every parameter from the table through the existing shared controls (no new raw controls).

## Verify-first result for delay / chorus / flanger
Already real, not preset-only: delay p3 ping-pong, p4 sync, p5 note, p6 right offset; chorus/flanger p5 sync, p6 note, read the graph tempo map (`Dsp.h` header + `modulation()`); native test already measures 1/8 @ 120 BPM = 250 ms and 90 BPM = 333.3 ms. `test/effectsPack.test.ts` pins the indices and the header text. No change needed.

## Decisions
- Imager crossovers: first version used subtractive splits; the native test showed only ~7–11 dB side removal below the crossover, so it was replaced by LR4 crossovers. Consequence (documented in the header): at 100 % widths the magnitude is flat but the phase is all-pass shifted, so dry/wet below 100 % would comb. Default dry/wet is 100 %.
- Transient shaper: first version gave a +4 dB constant boost on steady tones; fixed with a peak-held rectified level and a 1 dB dead band.
- Protocol: new field-level version 44 only for chains holding kinds ≥ 20; older chains keep their versions.
- Format: new types grow the saved format (existing `insertGrowsFormat` rule: unknown to V1 table) — no `MUSIC_VERSION` bump, per MX-contract.
- Wire-validator tests that used kind 20 as "unknown" now use kind 25 (`audioInserts`, `builtinFxWiring`, `vocalChainAmp`, `multibandEditor`, `stripDeEsser` tests).

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/effectsPack.test.ts test/audioInserts.test.ts test/builtinFxWiring.test.ts test/vocalChainAmp.test.ts test/multibandEditor.test.tsx test/stripDeEsser.test.ts test/graphTempo.test.ts test/insertEditor.test.tsx`: all pass.
- Native: `cmake --build native/audio-service/build --config Release --target mm_dsp_test`, then `test/dspEngine.test.ts`: `✔ native processors: all headless tests pass` (includes the new "creative fx" block: block-size identity for all five at 1/64/333/4096, level, sync = 0.5 Hz equality, SVF responses, envelope follower, transient onset/level independence, imager mono/side removal, crusher grid/hold/passthrough). Two failures were found and fixed on the way (transient steady-tone boost; imager side removal).
- UI/command gate: `test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts`: 113 pass, 0 fail.
- Full `npm test`: see the commit message / log line for the result.

## Not done / follow-ups
- Factory presets for the five types (only defaults exist), help page and tutorial (docs/help is lane B), fixture-based native insert parity via `planning/hw.ps1` on a real device (harness paused, no device run).
- Real-time sample-rate checks at 44.1/96 kHz for the new types are covered only by the 48 kHz native test.
- Registry/exposed-commands: nothing added (inserts are data, behind `musicStudio`).

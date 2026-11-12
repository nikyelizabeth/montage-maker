# Factory preset bank (DAW-GAP-SL2)

First-party preset files for Montage Mirage Music Studio. All content is original synthesis parameters (no scraped packs).

## Layout
- `polysynth/` — PolySynth voices (`montage-polysynth-preset`)
- `inserts/` — built-in insert FX (`montage-insert-preset`), today's INSERT_TYPES only
- `kits/` — 808/909-style **synthesis recipes** (`montage-factory-synth-kit`); PCM deferred until SL1
- `bank-index.json` — counts and file list
- `manifest.partial.json` — SL1-shaped provenance rows (no CI yet)

## Product wiring
These files are the authored bank. `INSTRUMENT_PRESETS` and `FACTORY_PRESETS` freeze the same voices/params into shared pure data (no Node I/O); `test/presetsLoad.test.ts` checks bank ↔ compiled parity. Kit recipes stay behind `factorySynthKits` until DAW-GAP-SL1 PCM exists — they are not rendered or offered in the Sampler.

## Licence
own-synthesis / Montage Mirage. No third-party samples.

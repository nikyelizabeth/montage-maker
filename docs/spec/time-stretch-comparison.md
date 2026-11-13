# Time-stretch / pitch shift: backend comparison (DAW-E9, 2026-11-12)

Owner decision 2026-11-06 (planning/roadmap/DECISION-2026-11-06-licensing-split.md §3): one replaceable backend interface, licence-safe default, no purchase, keep a Rubber Band slot. Interface: `StretchBackend` in `src/shared/music/stretchDsp.ts`; project data stores ratio, semitones, quality and warp markers only, never a backend id.

## Licences (checked 2026-11-12 from npm registry metadata, `npm view`)

| Candidate | Package / version | Licence | Fit with the proprietary policy |
|---|---|---|---|
| Own implementation (`mirage`) | in-tree | ours | Fits. Chosen default. |
| Signalsmith Stretch | `signalsmith-stretch` 1.3.2 (JS/WASM, no dependencies) | MIT | Fits (notice needed). Measured on this PC (DAW-E9b, below); not adopted, package removed again. |
| SoundTouch | `soundtouchjs` 0.3.0 (C++ upstream LGPL 2.1) | LGPL-2.1 | Only as a dynamically linked, replaceable library with relinking terms; not worth the packaging cost while MIT and own options exist. Not chosen. |
| Rubber Band | `rubberband-wasm` 3.3.0 (C++ upstream GPL v2+) | GPLv2 or commercial | GPL cannot ship. Slot kept (`RESERVED_BACKENDS`); a commercial licence is an owner decision (vendor: Particular Programs Ltd / Breakfast Quay, https://breakfastquay.com/rubberband/license.html; price and terms not fetched, no contact made). |

## Measured: own backend on this PC (2026-11-12, `test/timeStretch.test.ts`, Node 24, single thread)

Input: 2 s stereo 440 Hz sine at 48 kHz, stretched 2x (4 s out).

| Mode | Method | Time | Cost per output second | Pitch error at 2x | Pitch error at +12 st |
|---|---|---|---|---|---|
| Draft | WSOLA, 1024-sample frames, ±256 search on 1/8 decimated guide, linear resampler | 57–73 ms | ~0.015–0.018 s (≈ 55–70x real time) | −0.05 cents | < 5 cents (test bound) |
| Normal | WSOLA, 2048-sample frames, ±1024 search on 1/4 decimated guide, 8-zero windowed-sinc resampler | 142–144 ms | ~0.036 s (≈ 28x real time) | 0.00 cents | < 5 cents |
| High | Phase vocoder, 4096-sample frames, 75 % overlap, identity phase locking, 16-zero windowed-sinc resampler | 352–432 ms | ~0.09–0.11 s (≈ 9–11x real time) | 0.00 cents | < 5 cents |

The UI shows these as Low / Medium / High CPU. Level is kept within 1 dB on the sine (test). Output length is exact (the map's end) in every mode.

## Measured: objective quality corpus, both backends (DAW-E9b, 2026-11-12, `npm run bench:stretch`)

Corpus and metrics: `scripts/bench/stretchCorpus.ts` (synthetic only, no recorded audio). 2 s mono at 48 kHz, Node 24.17.0, single thread, this PC (lane A dev machine, other lanes idle-ish; CPU numbers are one run each, ±20 % between runs).
- **speech**: formant-shaped pulse train (f0 140 Hz, resonances 700 / 1220 / 2600 Hz) with a 4 Hz syllable envelope.
- **polyphonic**: C major chord (C4 E4 G4) of band-limited saw waves.
- **transients**: synthetic drum hit (noise burst + 80 Hz body) every 250 ms.
- Each condition has an analytic IDEAL reference: the same signal synthesised at the target length (stretch), or with every partial transposed (pitch; no formant preservation asked of either backend). Drum pitch reference = hit played faster at the original times (an approximation).
- **LSD**: log-spectral distance (dB), STFT 2048 / hop 512, 50 Hz–12 kHz, −80 dB floor. **SC**: spectral convergence. Lower is better for both. **Pitch err**: worst error of the expected partials (speech harmonics 1–3, chord roots). **Attack kept**: share of each hit's energy in its first 10 ms vs the reference (100 % = as sharp as ideal). **Offset**: timing of the drum output vs the reference (energy-envelope cross-correlation).
- Signalsmith was driven offline through its WASM core (`scripts/bench/signalsmithStretch.ts`) with the library's own latency handling (seek + feed-ahead like its worklet), default tonality limit 8 kHz, formants off; output aligned to the reference within 0–7 ms (checked in `test/stretchQuality.test.ts`).
- Comparison WAVs: `%TEMP%\mm-stretch-bench\` (not committed).

Summary (mean over 0.5x, 0.8x, 1.25x, 2x, +12 st, −12 st):

| Backend | Signal | mean LSD dB | mean SC | worst pitch err (cents) | mean attack kept % | total CPU ms (6 runs) |
|---|---|---|---|---|---|---|
| mirage-draft | speech | 1.75 | 0.031 | 0.9 | — | 116 |
| mirage-normal | speech | 2.61 | 0.215 | 0.6 | — | 405 |
| mirage-high | speech | **0.32** | **0.012** | −0.2 | — | 549 |
| signalsmith | speech | 1.81 | 0.072 | −8.6 | — | 156 |
| signalsmith-cheaper | speech | 3.50 | 0.142 | 48.0 | — | 106 |
| mirage-draft | polyphonic | 10.56 | 0.384 | 57.5 | — | 95 |
| mirage-normal | polyphonic | 6.03 | 0.263 | 13.9 | — | 399 |
| mirage-high | polyphonic | **3.16** | **0.218** | −0.1 | — | 482 |
| signalsmith | polyphonic | 4.65 | 0.242 | −20.3 | — | 155 |
| signalsmith-cheaper | polyphonic | 6.69 | 0.285 | −22.0 | — | 104 |
| mirage-draft | transients | 4.52 | 0.439 | — | 92 | 95 |
| mirage-normal | transients | 5.60 | 0.552 | — | 71 | 411 |
| mirage-high | transients | 5.57 | 0.437 | — | 69 | 481 |
| signalsmith | transients | **3.87** | **0.395** | — | 81 | 148 |
| signalsmith-cheaper | transients | 5.64 | 0.402 | — | 80 | 105 |

Per condition (LSD dB / SC / pitch err cents or attack % / offset ms):

| Signal | Condition | mirage-draft | mirage-normal | mirage-high | signalsmith | signalsmith-cheaper |
|---|---|---|---|---|---|---|
| speech | 0.5x | 1.63 / 0.033 / 0.8 | 2.25 / 0.208 / 0.5 | 0.34 / 0.023 / 0.0 | 1.89 / 0.128 / −2.0 | 3.08 / 0.218 / −0.4 |
| speech | 0.8x | 1.22 / 0.029 / 0.3 | 2.10 / 0.212 / 0.2 | 0.15 / 0.003 / 0.1 | 1.29 / 0.036 / −0.8 | 2.06 / 0.086 / 0.4 |
| speech | 1.25x | 1.27 / 0.030 / 0.0 | 2.17 / 0.218 / −0.1 | 0.17 / 0.003 / 0.1 | 1.16 / 0.020 / 0.6 | 2.58 / 0.056 / 1.0 |
| speech | 2x | 1.41 / 0.031 / −0.3 | 2.45 / 0.220 / −0.4 | 0.35 / 0.009 / 0.1 | 2.41 / 0.132 / 4.2 | 4.92 / 0.206 / 5.0 |
| speech | +12 st | 4.57 / 0.035 / −0.3 | 5.16 / 0.219 / −0.4 | 0.67 / 0.012 / 0.1 | 3.00 / 0.060 / 3.5 | 6.66 / 0.155 / 3.6 |
| speech | −12 st | 0.42 / 0.030 / 0.9 | 1.53 / 0.213 / 0.6 | 0.24 / 0.023 / −0.2 | 1.12 / 0.056 / −8.6 | 1.73 / 0.131 / 48.0 |
| polyphonic | 0.5x | 11.23 / 0.384 / 18.2 | 6.60 / 0.266 / 13.9 | 3.31 / 0.230 / 0.0 | 3.78 / 0.230 / 0.0 | 6.34 / 0.243 / −0.2 |
| polyphonic | 0.8x | 8.96 / 0.334 / −54.2 | 4.68 / 0.199 / 3.4 | 2.96 / 0.188 / 0.1 | 3.60 / 0.196 / 0.1 | 4.61 / 0.197 / 0.1 |
| polyphonic | 1.25x | 8.30 / 0.313 / 57.5 | 4.54 / 0.214 / −2.7 | 3.20 / 0.207 / 0.1 | 4.01 / 0.217 / 0.1 | 5.26 / 0.219 / −0.3 |
| polyphonic | 2x | 10.25 / 0.364 / 15.3 | 5.91 / 0.246 / −6.8 | 3.77 / 0.227 / 0.1 | 4.33 / 0.233 / 0.1 | 8.15 / 0.410 / 0.1 |
| polyphonic | +12 st | 20.16 / 0.476 / 15.9 | 10.86 / 0.260 / −6.9 | 2.95 / 0.221 / 0.0 | 8.84 / 0.239 / 5.0 | 12.12 / 0.260 / 3.6 |
| polyphonic | −12 st | 4.44 / 0.435 / −17.8 | 3.62 / 0.390 / 13.8 | 2.80 / 0.234 / −0.1 | 3.35 / 0.340 / −20.3 | 3.65 / 0.383 / −22.0 |
| transients | 0.5x | 5.38 / 0.467 / 133 % / 1.0 | 7.23 / 0.388 / 91 % / −1.7 | 5.74 / 0.468 / 98 % / 0.0 | 3.61 / 0.467 / 109 % / −4.0 | 4.40 / 0.491 / 101 % / −2.0 |
| transients | 0.8x | 1.44 / 0.162 / 108 % / 0.3 | 1.65 / 0.106 / 80 % / 0.7 | 3.23 / 0.169 / 91 % / 2.7 | 1.21 / 0.165 / 96 % / −0.3 | 2.25 / 0.203 / 93 % / 0.7 |
| transients | 1.25x | 2.70 / 0.214 / 88 % / −1.7 | 3.48 / 0.373 / 84 % / −1.7 | 3.95 / 0.191 / 75 % / 3.0 | 1.90 / 0.180 / 78 % / −0.7 | 3.53 / 0.195 / 70 % / 1.0 |
| transients | 2x | 4.84 / 0.640 / 58 % / 4.3 | 6.79 / 0.926 / 62 % / −11.3 | 6.25 / 0.625 / 39 % / 13.0 | 5.29 / 0.499 / 48 % / 6.7 | 9.00 / 0.513 / 53 % / 0.7 |
| transients | +12 st | 5.80 / 0.645 / 64 % / 2.0 | 6.30 / 0.878 / 50 % / −5.7 | 5.65 / 0.635 / 46 % / 6.7 | 4.38 / 0.592 / 60 % / 2.7 | 6.54 / 0.555 / 62 % / 1.7 |
| transients | −12 st | 6.95 / 0.505 / 100 % / 2.0 | 8.13 / 0.641 / 57 % / −3.3 | 8.59 / 0.536 / 63 % / 0.0 | 6.85 / 0.464 / 93 % / −2.7 | 8.14 / 0.453 / 98 % / 1.3 |

CPU per run (ms, 2 s input; x real time = output seconds per CPU second): mirage-draft 6–35 ms (≈ 60–290x), mirage-normal 24–148 ms (≈ 14–56x), mirage-high 26–173 ms (≈ 12–41x), signalsmith 12–44 ms (≈ 48–92x), signalsmith-cheaper 8–31 ms (≈ 112–134x). The full per-row table (with CPU columns) is printed by `npm run bench:stretch`.

### Reading the numbers

- **Polyphonic**: own `high` (phase vocoder) is best at every ratio and the only mode with < 0.2 cents pitch error everywhere; Signalsmith is second (4.65 dB vs 3.16 dB mean LSD) and drifts −20 cents at −12 st with its default tonality limit.
- **Speech-like**: own `high` is clearly best (0.32 dB); Signalsmith is close to own `draft`.
- **Transients**: Signalsmith default is best on LSD/SC (3.87 dB vs 4.52 dB for own `draft`); own `draft` keeps attacks sharpest (92 %); own `high` smears most at 2x (39 % attack kept). Own `normal` lands hits 11 ms early at 2x (WSOLA search window) — a known WSOLA trait, recorded, not changed here.
- **CPU**: Signalsmith default is about 3x faster than own `high`.
- Own `normal` (WSOLA, 43 ms frames) scores worse than own `draft` on speech SC (0.215 vs 0.031); its wider search splices at period jumps on this pulse-train voice. Recorded as a tuning follow-up, not changed in DAW-E9b.

### Decision (DAW-E9b)

Signalsmith is **not clearly better on the corpus**: it is worse than own `high` on polyphonic and speech material and only wins on transients and CPU. The rule for switching the default (better on polyphonic AND transients without a CPU blow-up) is not met, and the rule for registering it as a second backend ("clearly better") is not met either. So it is **not registered**, the package was removed from package.json/package-lock.json again, and no MIT notice is needed. The bench adapter stays in `scripts/bench/` so the measurement can be repeated (`npm install --no-save signalsmith-stretch@1.3.2`, then `npm run bench:stretch`). A transient-preserving mode (Signalsmith-like) is a possible later improvement to own `draft`/`normal`.

## Criteria not yet measured (honest gaps)

- Real recorded material (voice, mixes): the corpus is synthetic by design (no copyrighted audio); listening tests on the saved WAVs are not a pass/fail gate.
- Latency / real-time behaviour: not applicable to the shipped path. The stretched audio is rendered OFFLINE once into a derived file (like Reverse); the real-time engine plays that file, so the audio thread never runs the stretcher, never allocates for it and live playback equals export sample for sample. A live (unrendered) stretcher would be a separate decision.
- Web/WASM: the own backend is plain TypeScript with no Node or Electron imports, so it runs unchanged in a browser or worker (size ≈ 15 kB source). Signalsmith ships a WASM build (232 kB unpacked).

## Choice

Default `mirage` (own code). Formant preservation: not offered (no backend supports it today; the High mode label says "no formant preservation"). Rubber Band: not bundled; slot kept.

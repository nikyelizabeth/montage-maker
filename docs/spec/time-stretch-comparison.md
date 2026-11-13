# Time-stretch / pitch shift: backend comparison (DAW-E9, 2026-11-12)

Owner decision 2026-11-06 (planning/roadmap/DECISION-2026-11-06-licensing-split.md §3): one replaceable backend interface, licence-safe default, no purchase, keep a Rubber Band slot. Interface: `StretchBackend` in `src/shared/music/stretchDsp.ts`; project data stores ratio, semitones, quality and warp markers only, never a backend id.

## Licences (checked 2026-11-12 from npm registry metadata, `npm view`)

| Candidate | Package / version | Licence | Fit with the proprietary policy |
|---|---|---|---|
| Own implementation (`mirage`) | in-tree | ours | Fits. Chosen default. |
| Signalsmith Stretch | `signalsmith-stretch` 1.3.2 (JS/WASM, no dependencies) | MIT | Fits (notice needed). Not installed or measured here yet: follow-up. |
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

## Criteria not yet measured (honest gaps)

- Speech / polyphonic / transient material at 0.5x, 0.8x, 1.25x, 2x and ±12 st: no objective quality metric run yet (needs a reference corpus without copyright issues and a metric such as spectral convergence). Follow-up task 3580b.
- Signalsmith Stretch quality and CPU: not installed here; follow-up 3580b installs `signalsmith-stretch` in a test-only script, measures the same table and, if it is clearly better, registers it as a second backend (MIT notice added at that point).
- Latency / real-time behaviour: not applicable to the shipped path. The stretched audio is rendered OFFLINE once into a derived file (like Reverse); the real-time engine plays that file, so the audio thread never runs the stretcher, never allocates for it and live playback equals export sample for sample. A live (unrendered) stretcher would be a separate decision.
- Web/WASM: the own backend is plain TypeScript with no Node or Electron imports, so it runs unchanged in a browser or worker (size ≈ 15 kB source). Signalsmith ships a WASM build (232 kB unpacked).

## Choice

Default `mirage` (own code). Formant preservation: not offered (no backend supports it today; the High mode label says "no formant preservation"). Rubber Band: not bundled; slot kept.

# NATIVE-builtin-fx-delay-reverb-chorus (1.6.11) — report

Agent: claude-opus
Result: done (engine + data + presets + tests). Wiring the project tempo map into the graph is outside this task's Owns and is queued as `planning/queue/3499ueb-NATIVE-builtin-fx-tempo-map-wiring.md`.

## Journey status
No journey stage changes: the new controls and types are hidden (generic strip shows only the 1.6.10 sliders; chorus/flanger and the v2 presets stay out of the insert menu until the 3589h/3589i editors). Old projects sound identical (golden tests below).

## What and why
Touched modules: native audio service DSP (`native/audio-service/src/Dsp.h`), engine graph (`RtEngine.h`, tempo read only), shared insert tables (`src/shared/audioInserts.ts`), graph/protocol validators (`audioGraph.ts`, `audioProtocol.ts`: kind range + reserved ids only, as the G4 format note requires "in the same commit"), `InsertStrip.tsx` (type name map only), presets, tests, docs.

1. **Delay tempo sync** — appended p4 sync, p5 note value (18 choices: 1/1..1/32 x straight/dotted/triplet), p6 right-channel offset %. Tempo source: an immutable tempo map in the engine graph (`GraphSpec/Graph::tempo`, `mmdsp::TempoSeg`), validated in `Controller::setGraph`, read on the audio thread through a `TempoCursor` per frame (one binary search per block, no locks/IPC/allocation), at `pos0 - lag` of the graph being mixed. Tempo changes glide the read position (45 ms, rate-independent) — no clicks. No map = the manual time (senior-engineer recommendation).
2. **Reverb** — appended pre-delay (0..200 ms), decay time RT60 (0.2..20 s; below 0.2 = from size, the 1.6.10 sound), wet low cut / high cut (12 dB/oct), early-reflection share (8 taps). Comb gains g = 10^(-3·len/(fs·RT60)) (Schroeder 1962). All lines in the existing heavy buffer (allocated off the audio thread).
3. **Chorus (12) / Flanger (13)** — two types, per the approved G4 format note table (the task text said one `modulation` type; the format note is authoritative). Hermite-interpolated modulated delay, one LFO evaluated once per frame (voices/right channel by rotation), phase 0 at reset, optional tempo-synced rate, flanger feedback ±0.95. Wire ids 10/11 stay reserved (run as empty in native, refused by TS validators).
4. **Presets** (new ids, v2): Slap 1/16, Quarter echo, Ping-pong 1/8 dotted, Small room (0.6 s), Plate-ish, Large hall (3.5 s), Vocal chorus, Jet flanger. Existing factory presets unchanged (frozen per id).
5. THIRD-PARTY-AUDIO row (own code; Schroeder 1962 cited; no Freeverb/GPL code).

## Review
senior-engineer (sonnet), once, on the tempo-source design: "Proceed with changes". Accepted: manual time when no map (not 120 BPM); lookup at pos0 - lag; tempo view from the graph actually being mixed; map validation (strictly increasing, finite 20..999, <= 4096); synced glide in seconds (unsynced keeps the 1.6.10 coefficient for bit-identity); engine-level block-size test. Deferred to 3499ueb: the service-level live == export test once the map is wired.

## Tests (real output)
- `npm run build:native`: ok (only the pre-existing C4244 warning in dsp_test.cpp testEq).
- `node --test test/dspEngine.test.ts` (mm-dsp-test, ALL PASSED) diagnostics:
  - `1/8 @ 120 BPM: echo at 12000 frames = 250.000 ms`
  - `1/8 @ 90 BPM after the change: echo at 16000 frames = 333.333 ms`
  - `decay 1.0 s: measured RT60 0.998 s`, `decay 4.0 s: measured RT60 4.003 s` (±15 % required)
  - `silent tail: first 5 s median 1.949 ms/s, last 5 s median 1.923 ms/s` (no denormal slowdown, FTZ off)
  - `flanger 1 ms: 500 Hz -278.4 dB, 1500 Hz -263.2 dB, peak 1000 Hz 0.00 dB`; `flanger 2 ms: 250 Hz -288.7 dB, 750 Hz -272.7 dB, peak 500 Hz 0.00 dB` (notch spacing = 1/delay)
  - `echo of a clip at 48000: 60001 (120 BPM), 64001 (90 BPM from 24000)` — engine render, identical hashes at 64/128/480-frame blocks, 0 allocations
  - golden: delay and reverb with appended defaults == verbatim 1.6.10 copies (hash, blocks 64 and 512, default and edited params); chorus/flanger (synced and free) bit-identical at 64/128/333/480-frame blocks
- CPU per stereo instance, 48 kHz (budget reverb <= 4 %, delay/modulation <= 1 %):
  | effect | 64 | 128 | 512 frames |
  |---|---|---|---|
  | delay (synced, right offset) | 0.104 % | 0.105 % | 0.091 % |
  | reverb (decay 3 s, pre 40 ms, early 0.4, cuts) | 0.436 % | 0.451 % | 0.438 % |
  | chorus (4 voices) | 0.579 % | 0.557 % | 0.633 % |
  | flanger | 0.291 % | 0.259 % | 0.297 % |
  (first chorus version measured 1.17 %; changed to one sin/cos per frame.)
- `npm run typecheck`: clean.
- Insert tests: audioInserts 13/13, presetsLoad, audioInsertsCompat, builtinFxWiring: 33 pass / 0 fail.
- Full `npm test`: tests 4482, pass 4479, fail 0, skipped 3.
- `npm run test:native`: tests 115, pass 113, fail 0, skipped 2.
- `npm run build`: ok. `npm run docs:map`: regenerated (1965 files).

## Test changes (why)
- `chains-newer.json`: its "known type with appended parameters" reverb had 5 values — now a valid 1.6.11 reverb — so it gets 9 values (more than this build knows) to keep testing the unavailable path. Foreign type in audioInsertsCompat renamed `chorus` -> `ensemble` (chorus is now known). Reverb table length assert 3 -> 8.
- builtinFxWiring: the graph carries the stored canonical (1.6.10-length) params; expectation sliced accordingly (native fills appended defaults).
- Preset counts 30 -> 38.

## Deviations / decisions
- Chorus + flanger as two types (G4 format note) instead of one `modulation` type (task text).
- Touched `audioGraph.ts`/`audioProtocol.ts` (kind range, reserved ids, heavy kinds) and `InsertStrip.tsx` (name map) outside Owns: required by the format note / the type system; no behaviour change for existing types.
- No protocol bump: the app never sends kinds 12/13 yet (hidden). Protocol 24 lands with the wiring task 3499ueb.
- No help page / screenshots: nothing user-visible yet (hidden until editors 3589h/3589i, which own the help pages).
- `planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md` was already modified (uncommitted, not mine) on entry; left untouched and not committed.

## Follow-ups
- `planning/queue/3499ueb-NATIVE-builtin-fx-tempo-map-wiring.md` (protocol 24, project tempo map -> graph, service live == export for synced delay / chorus / flanger).

## Commits
See CODEX-LOG line (single commit for this task).

# FEATURE-convolution-reverb — report

Agent: claude-opus
Result: partial (engine, built-in IRs, parameters, presets, decay drawing, help text, docs done; user IR files + import button + in-app screenshots moved to planning/queue/3591a-FEATURE-convolution-reverb-user-ir.md, UI review 3591a1)

## Journey status
Music Studio (behind `musicStudio`): a creator can now add **Convolution reverb** from **+ Insert** on any track, bus or the master, pick one of six built-in spaces, shape it (pre-delay, decay trim, width, cuts, output, dry/wet), automate the continuous parameters, save/reopen the song and export it; the export equals what plays live sample for sample. Loading one's own IR file is not possible yet (follow-up 3591a). No passing journey stage regressed (full npm test below).

## What and why
- **DSP** (`native/audio-service/src/Convolver.h`): own JUCE-free partitioned FFT convolution. Three uniform stages (128 / 1024 / 8192-frame partitions, non-uniform overall), latency **128 frames** at any rate, reported to PDC through `latencyFor`. All work is tied to the absolute input sample count (a tick every 128 frames); the 1024/8192 stages start at IR offset 2P−128 so their work (FFT pass groups, multiply-accumulate slices, inverse FFT) is spread over the P/128 ticks before it is due: no 16384-point FFT inside one callback. Output is bit-identical for any block size. `reset()` is cheap enough for the audio thread (~0.5 MB cleared; stale delay-line slots are skipped by a fill counter).
- **Built-in IRs** (`ConvIr.h`): six spaces made by our own code (deterministic xorshift noise, two-band exponential decay, sparse early reflections; spring = echo train through 64 all-passes): Small room 0.59 s, Studio room 1.13 s, Concert hall 3.13 s, Cathedral 7.09 s, Plate 2.35 s, Spring 2.12 s (lengths at 48 kHz). Each channel normalised to energy 0.5. Decay trim keeps 10–100 % and fades the last 20 % with a raised cosine. Licence-clean (own copyright); no file shipped, generated at the engine rate.
- **Engine** (`Dsp.h`, `RtEngine.h`): insert kind **14 `ConvReverb`**. `InsertParams::conv` / `convOld` atomics; `Controller::syncConv` builds the convolver on the control thread when IR, trim or rate change (tag compare, no rebuild for other params), `Engine::attachConv` moves the old one to `convOld`, the audio thread crossfades (equal power, ~50 ms), `Engine::collectConv` detaches after 2 blocks + kMaxBlock + fade frames and frees 2 blocks later; removal detaches after the removal glide; the engine frees everything on destruction. Wet chain after the convolver: width (mid/side, glided), low/high cut (biquads), output gain (glided). Protocol **27** (field-level, like 23–25).
- **Shared / UI**: `convReverb` in `INSERT_TYPES` (id 14, 8 params: ir, predelay, trim, width, lowcut, highcut, output, source), default dry/wet 25 %, `CONV_REVERB_LATENCY_FRAMES = 128`. IR/trim/source are not automatable (they rebuild the convolver). `source` (own file) is `hidden: true` in the editor until 3591a (new `ParamSpec.hidden`) so no control does nothing. Editor decay drawing for the built-in IR (`convDecayEnvelope`, mirror of the native recipes, parity-tested). Six factory presets (one per IR, preset file version 2) in `FACTORY_PRESETS` and `assets/music/presets/inserts/`.

## Codex decisions
- **Own convolver instead of `juce::dsp::Convolution`** (task text named JUCE's). Reasons: Dsp.h and its test targets (mm-dsp-test, mm-rt-test, mm-pdc-test) are JUCE-free by design; JUCE loads/swaps IRs on its own background thread, so when a new IR becomes audible depends on thread timing, which breaks the required offline == real-time and 0/1/N-worker bit-identity. The own version is ~450 lines, deterministic and fully tested against direct convolution.
- **Synchronous IR build on the control thread** (tens of ms for the cathedral): acceptable for setInsert/setGraph; a background builder can come later if long user IRs make the control thread slow (noted for 3591a).
- **IR choice / decay trim / source not automatable**: they require a new convolver (allocation), which the audio thread must never do.
- **Pre-delay change** jumps (no glide); smeared by the reverb itself. Automating it fast may sound zippery; documented as acceptable.
- **Sample-rate change**: built-in IRs are generated at the engine rate when the insert is (re)written; an engine rate change without a graph re-publish keeps the old IR (plays slightly shifted in pitch/time) until the next chain write. Recorded for 3591a.
- **Owns deviation**: `assets/music/presets/inserts/` (6 preset files) and the protocol/version tests were touched; both are required by the preset bank and protocol-gate tests.

## Commits
- 82535a400 cp1a: convolver + built-in IRs + dsp tests
- 2f55a90d1 cp1b+cp2: engine integration, protocol 27, shared table, fixtures, rt_test
- 3d0176dcb cp2 presets
- dcaad26cb cp4 (visual): decay drawing
- (final commit) docs/help, matrix, third-party row, protocol version tests, report, follow-ups

## Tests (real output)
- `node --test test/dspEngine.test.ts` (mm-dsp-test): pass. Convolver vs direct convolution: mono 3000 frames max error 7.36e-08, stereo 20000 frames 1.83e-07, true stereo 18000 frames 2.69e-07; bit-identical at 1/64/100/512/4096-frame blocks; pre-delay 500 frames max error ≤3.28e-07; no allocation in process(). Engine: latency 128, render identical at 64/128/480, no allocation, IR change while playing: no allocation, largest step 0.0133 around the change vs 0.0097 before (bound 1.5x), previous IR freed; same IR settings = no rebuild; removal frees all convolver memory.
- `npm run test:rt`: ALL PASSED. New "graph chains: convolution reverb on a track and the master, offline == real-time at 64/128/512": max |diff| 0 at every block size for workers 0, 1 and 3; multicore fixture (now with a convolution reverb on aux2) bit-identical at 0/1/2/3/7 workers.
- `npm run test:pdc`: all PDC tests passed.
- `npm run test:native`: 120 tests, 118 pass, 0 fail, 2 skipped.
- TS: audioInserts, audioInsertsCompat (new fixture chains-1.6.12-conv.json round-trips byte-identical), insertEditor, presetsLoad, insertPresets, builtinFxWiring, automationInsert, musicAvailability, audioProtocol: pass. Full npm test: see the CODEX-LOG line / final section below.

## CPU budget per stereo instance (mm-dsp-test bench, 48 kHz, 2 s of noise; PC shared with other lanes, so figures are noisy — the block p99.9 is the meaningful real-time figure)
| IR | 64 frames | 128 frames | 512 frames | memory |
|---|---|---|---|---|
| stereo 2 s | 2.0 % of a core, block p99.9 20 % of its period | 1.8 %, p99.9 10 % | 2.0 %, p99.9 5 % | 4.3 MB |
| stereo 6 s | 3.1 %, p99.9 33 % | 3.1 %, p99.9 20 % | 2.8 %, p99.9 7 % | 10.3 MB |
| stereo 12 s | 3.7 %, p99.9 38 % | 3.7 %, p99.9 14 % | 4.6 %, p99.9 11 % | 19.0 MB |
| true stereo 12 s | 7.6 %, p99.9 72 % | 7.2 %, p99.9 39 % | 7.2 %, p99.9 19 % | 27.9 MB |
At 64-frame buffers every second callback carries a tick (head FFTs + one unit of each larger stage), so the p99.9 there is high for 12 s true-stereo IRs; reruns on the loaded PC ranged 65–100 %. Recommendation (follow-up, not a blocker): measure in QUIET mode; if confirmed, split the head work across two 64-frame halves or use a 64-frame head partition when the device buffer is 64.

## Third-party impulse-response libraries — research table for the OWNER (nothing downloaded, nothing bundled)
All licence statements below are from general knowledge, **unverified** (no page was fetched in this task); every row needs the owner/legal to read the current licence before any use. Recommendation: bundle only CC0 or our own; anything else stays a user download.
| Library | Licence (unverified) | URL | May we bundle? |
|---|---|---|---|
| OpenAIR (University of York) | per IR, many Creative Commons Attribution (some ShareAlike / NonCommercial) | https://www.openair.hosted.york.ac.uk/ | Only CC BY / CC0 items, with attribution; per-file check needed. Owner decision |
| Freesound impulse responses (various authors) | per file: CC0, CC BY, CC BY-NC | https://freesound.org/ | CC0 files yes after check; CC BY with attribution; never NC. Owner decision |
| MIT "IR Survey" (Traer & McDermott 2016) | research dataset; terms not known | https://mcdermottlab.mit.edu/Reverb/IR_Survey.html | Unknown — do not bundle without written terms |
| Aachen Impulse Response (AIR) database, RWTH | research use; terms not known | https://www.iks.rwth-aachen.de/en/research/tools-downloads/databases/aachen-impulse-response-database/ | Unknown — do not bundle |
| EchoThief (Chris Warren) | free download; terms not known (believed non-commercial) | http://www.echothief.com/ | Probably not; ask the author |
| Voxengo free IR packs | free to use; redistribution terms not known | https://www.voxengo.com/impulses/ | Probably not (redistribution); user download only |
| Samplicity "Bricasti M7" IR library | freeware, redistribution not allowed (believed); also names a hardware brand | (Samplicity website) | No (redistribution + trademark) |
| C4DM Room Impulse Response datasets (Queen Mary) | believed CC BY-NC-SA / research | https://www.c4dm.eecs.qmul.ac.uk/ | No (NC) |
Owner decision needed: whether to offer an in-app "get more spaces" link to user-downloadable libraries (no bundling), and whether any CC0 set should ship as an optional pack.

## In-app checks
None in this session: the editor uses the existing generic effect editor (jsdom tests cover the controls and the decay drawing). Real harness screenshots of the convolution reverb editor (all themes, 1366x768 + 1440x900) and the help-page image are checkpoint 4/5 of 3591a, followed by UIREVIEW 3591a1.

## Not done / follow-ups
- 3591a (queued): user WAV/AIFF IRs via the clip pipeline (protected projects: protected media, no plaintext), refusals (over 12 s, >4 channels, corrupt), IR source choice + import button, remaining tests, in-app screenshots, help screenshots.
- 3591a1 (queued): independent UI review.
- Proposal for planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md (dirty on entry, not edited here): add type row `14 convReverb, 8 params, protocol 27`.
- CPU at 64-frame buffers with 12 s true-stereo IRs: measure in QUIET mode (see above).
- Manager: delete — none.

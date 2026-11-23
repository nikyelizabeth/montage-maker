# AU-creative-fx — amp + cabinet inserts, vocal chain presets

Agent: claude
Release: 1.8.5 · Lane A
Result: done (harness paused: planning\NO-APP-HARNESS exists, no app screenshots)

## What / why
- **Amp (kind 18) and Cabinet (kind 19)** native inserts in `native/audio-service/src/Dsp.h` (original design, no third-party code, no IR files):
  - Amp: tightness high-pass → gain → oversampled asymmetric shaper (4 voicings: clean/crunch/lead/bass DI) → DC block → tone stack (bass shelf 120 Hz, mid bell 700 Hz, treble shelf 3.2 kHz) → level. Oversampling 1/2/4/8x; latency = the existing cascade (`oversampleLatency`), reported to PDC (also when bypassed, via the existing chain logic).
  - Cabinet: synthesised minimum-phase IIR voicing (5 models), 24 dB/oct fizz cut, mic brightness, level; **zero latency**. Does not reuse convReverb/saturation (AU-contract rule).
  - `kTypeCount` 18→20, `MAX_INSERT_KIND` 17→19, protocol 42→43 (`AMP_CAB_PROTOCOL`, field-level: only a chain holding kind 18/19 needs 43), all bumped together.
- **TS side** (`src/shared/audioInserts.ts`): types, ids, param tables (automatable gain/tone/level/brightness; voicing/model/oversampling are steps, not automatable), default mix, 7 factory presets (+ 7 bank JSON files in `assets/music/presets/inserts`, `own-synthesis`), chip/names. Generic InsertEditor renders them (shared fx editor pattern, all themes unchanged). A saved amp/cabinet counts as grown format (`insertGrowsFormat`, existing requires-features/unavailable path; an older build keeps it verbatim, bypassed, mix render refuses).
- **Vocal chains** (`src/shared/music/vocalChain.ts`): podcast, rap, singing, voice-over, each composed only from existing factory presets (≤6 inserts, fails honestly otherwise). Apply = one `setInserts` command through the shared `applyInsertChainCommand` (one undo step; locked track/folder/missing refused). UI: "Vocal chains" list with Apply in the existing Chains & presets card (`pluginManagerExtras.tsx`, store `applyVocalChainToSelected`). Protected projects: presets carry no media; the chain is stored with the sealed project like any insert.
- `package.json`: added `test:dsp` (runs `mm-dsp-test.exe`; no other npm script ran it).

## Touched modules
native `Dsp.h`, `Main.cpp` (protocol constant), tests `dsp_test.cpp` / `rt_test.cpp`; `src/shared/audioInserts.ts`, `audioGraph.ts`, `audioProtocol.ts`, `music/vocalChain.ts`, `music/insertChainPresets.ts` + `mixerView.ts` (chip labels), renderer `insertEditorModel.ts`, `pluginManagerExtras.tsx`, `store/insertChainPresets.ts`; docs `MAP.md`, `THIRD-PARTY-AUDIO.md`. No new dependency. Nothing added to `exposed-commands.json`.

## Evidence (real output)
- `npm run typecheck`: clean.
- `npm run build:native`: built. `npm run test:dsp`: **ALL PASSED**, including new `amp + cabinet`: latency 0/43/50/53 = cascade, impulse peak at reported latency (1x/2x/4x), cabinet voicing (e.g. cabinet 2: 30 Hz −15.8 dB, 1 kHz +1.3 dB, 10 kHz −27.4 dB), tone-stack lift checks, offline == RT bit-identical for all voicings/models at blocks 64/128/333, output finite/bounded.
- `npm run test:rt`: **ALL PASSED**, new `testAmpCabinetChain`: PDC = amp latency, cabinet 0, bypassed keeps latency, render finite.
- `npm run test:native`: tests 129, pass 127, fail 0 (2 skipped).
- New `test/vocalChainAmp.test.ts` + updated `audioInserts` / `audioGraph` / `audioProtocolV2` / `hardwareInsert` / `stripDeEsser` / `builtinFxWiring` / `multibandEditor` / `presetsLoad` tests: final targeted run 25/25 pass (+ earlier 66/66 audio set).
- Gate set `qaUi + shortcutSnapshot + automation* + uiSecurity*`: 113 tests, 113 pass, 0 fail (re-run after the UI change).
- Full `npm test`: first run 3 stale-count/kind-18 failures, second 1 (bank-file count 52→59); all fixed. Final full run: tests 7315, pass 7303, fail 0, skipped 12. `npm run build`: ok. `docs:map:check`: current.

## Deviations / decisions
- Amp "models" are generic voicings, not emulations of named products (patent checklist: static waveshaper + tone-stack EQ only).
- Cabinet is synthesised IIR instead of IR convolution: no IR licence question, no latency, no allocation.
- No separate UIREVIEW queued (default per task: reuses Effects/Plug-in manager card).
- No harness screenshots (paused). No help page: lane B owns docs/help (AU-help-tutorials).
- Not tested on real devices (OWNER-PRESENT).

## Follow-ups
- AU-help-tutorials should cover amp/cabinet/vocal chains.
- Patent §B amp-sim check recorded; attorney packet before public release.

Manager: delete — none.

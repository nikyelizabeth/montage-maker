# MX-4 project pan law
Agent: Claude
Result: partial (engine, model, graph, tests done; UI/journey/help in 3440e-MX-4b-pan-law-ui-and-parity.md)

## What
- Native: `panGains(pan, l, r, law)` in RtEngine.h; laws 0 / -3 / -4.5 / -6 dB. -3 = old constant power, bit-exact (test). `Graph.panLaw` is immutable with the graph, `GraphSpec.panLaw` validated (0..3), Main.cpp `parseGraph` accepts `panLaw` in dB (exactly 0/-3/-4.5/-6). A graph swap with another law recomputes slot gains once on the audio thread (no allocation, no waiting).
- Shared: `master.panLawDb` (absent = -3), validated in readMusic, op `setPanLaw` (-3 removes the field), graph key `panLaw` omitted at default so default graphs are byte-identical, `sectionToGraph`, instrument bounce and track bounce carry the law. Live, bounce and export share the native mixer.
- Decision: the law applies to mono sources (instrument/MIDI/synth); stereo audio keeps balance behaviour in every law. 0 dB = constant power x sqrt(2); -6 linear; -4.5 geometric mean (centre -4.515 dB).

## Evidence
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/panLaw.test.ts test/audioGraph.test.ts test/musicModel.test.ts test/clipEnvelope.test.ts`: 30 pass, 0 fail.
- `npm run build:native` OK; `planning/hw.ps1 test-rt`: "MX-4: pan law ... " section ran, ALL PASSED (every law x pans -1,-0.5,0,0.25,1 vs reference; centre levels; default bit-exact; live swap; law 4 refused).
- `planning/hw.ps1 test-native test/native/audioClipNative.test.ts` (runs the whole native suite): 52 tests, 52 pass, 0 fail, including the new real-service test (default = no field byte for byte, four laws render differently, bad law refused).
- `npm run docs:map` regenerated.
- Not run: full `npm test` and `npm run build` (done at the last commit of the follow-up), harness (no UI changed).

## Follow-ups
- 3440e-MX-4b-pan-law-ui-and-parity.md: UI control, command registry, harness journey with save/reopen/protected/export checksum, help page and screenshot.
- Dirty on entry and left uncommitted: planning/CODEX-LOG.md, planning/CODEX-TASK.md, planning/app/checks/ux-click-count.mjs, planning/queue/3435h5b-UX-ui-qa-gate-b.md (deleted), Testing/.

# NATIVE-builtin-fx-tempo-map-wiring (1.6.11, lane A)

Agent: claude-opus
Result: done

Re-run note (2026-11-18, claude-opus): the runner re-promoted this task from planning/queue/3499ueb-NATIVE-builtin-fx-tempo-map-wiring.md although it was already done in 8e4742b50 (an ancestor of develop HEAD c8838a8df; Main.cpp parseGraph still reads `tempo`). No code redone. Spot check today: `node --import ./test/ts-hooks.mjs --test test/audioProtocolV2.test.ts test/builtinFxWiring.test.ts` -> tests 14, pass 14, fail 0. Dirty paths on entry (not mine, not committed): Testing/, native/audio-service/src/PluginHost.cpp.tail.txt, vendor/ffmpeg-public-safe/, and the runner's queue-file deletion. Manager: the 3499ueb queue file was a stale duplicate.

Journey status: no journey change. Synced delay / chorus / flanger now follow the project tempo map live and in export; graphs without a synced insert are byte-identical to before (no `tempo` field), so nothing else changes.

## What / why
The engine already read `Graph::tempo` (previous task) but nothing filled it, so synced inserts fell back to their manual time/rate. This task fills it from the project.

Touched modules: native audio service protocol (`native/audio-service/src/Main.cpp` parseGraph + kProtocolVersion), `src/shared/audioGraph.ts` (graph contract), `src/shared/audioProtocol.ts` (version gate), new `src/shared/music/graphTempo.ts`, `src/shared/audioPlayback.ts` (one call in sectionToGraph), tests.

1. **Protocol 24.** Graph JSON field `tempo: [[timelineSample, bpm], ...]`: 1..4096 segments, whole samples strictly increasing (>= -max count-in), BPM 20..999. Parsed in Main.cpp parseGraph (same rules as Controller::setGraph) and in `validateGraphDescription` (TS). `requiredVersion` is field-level: a `setGraph` with `tempo`, or any insert of kind > 9 (chorus 12, flanger 13) in `setInsert` / graph chains, needs 24 (`TEMPO_MAP_PROTOCOL`); kind 9 stays 23, old kinds keep 5 / 1.
2. **Graph builder.** `graphTempoMap(section)` converts the project tempo map with the same `TempoMap.ticksToSamples` as the metronome click planner. Steps: one segment per event. Ramps: one constant-tempo step per 1/16 note (coarser if > 4096 segments) using the step's average tempo, so beat positions match the ramp exactly at each step edge. BPM clamped from the project's 1..1000 to the engine's 20..999. Invalid map = undefined (synced inserts use the manual time, never a guessed tempo). `buildGraphDescription` writes `tempo` only when a chain holds a synced insert (`insertUsesTempo`: delay p4, chorus/flanger p5 == 1).
3. **Live == export** (test/native/audioRenderNative.test.ts): 120 -> 90 BPM at 1 s, synced 1/8 delay (wet only): real-time capture float hash == offline render; echo at exactly 12000 samples (250.000 ms) and 16000 samples (333.333 ms), +-1 sample asserted; the same graph without a map echoes at the manual 100 ms. Synced chorus and flanger: live == export bit-identical; the tempo map changes the chorus output.

## Codex decisions
- `tempo` is sent only when an insert is actually synced (not for every delay). Keeps every existing graph byte-equal and playable on a protocol 23 service. Cost: toggling Sync is a whole-graph swap (crossfade) rather than a setInsert; acceptable for a non-automatable switch.
- Ramps are stepped at 1/16-note resolution with exact edges (engine map is stepwise by design).
- Deviation: `src/shared/audioPlayback.ts` (sectionToGraph, the actual project -> graph builder) is outside the task's Owns list; one import + one spread line were needed to wire the map, no other change.
- No native-side field-level gate (same as protocol 23): the TS client refuses before sending.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/graphTempo.test.ts test/audioProtocolV2.test.ts test/asioDevices.test.ts test/automationWire.test.ts test/pluginSlotProtocol.test.ts test/pluginStateProtocol.test.ts test/audioInserts.test.ts test/audioInsertsCompat.test.ts test/builtinFxWiring.test.ts`: 76 tests, 76 pass after fixing my own test arithmetic (first run: 73/3, the 3 failures were wrong expected values in the new test, e.g. 8 beats at 120 BPM = 192000 not 96000).
- `npm run build:native`: ok (Main.cpp rebuilt).
- Native: `--test-name-pattern="tempo map|3589a:|3589c" test/native/audioRenderNative.test.ts`: 4 pass / 0 fail.
- Full `npm test`, `npm run test:native`, `npm run build`: see "Final checks" below.
- `npm run docs:map`: regenerated (1967 inventoried files).

## Final checks
- `npm test`: tests 4487, pass 4484, fail 0, skipped 3.
- `npm run test:native`: tests 116, pass 114, fail 0, skipped 2 (113 -> 114 pass: the new tempo-map test).
- `npm run build`: ok.
- `npm run docs:map:check`: "docs/MAP.md is current."
- No review agent: small task, protocol field on an already-reviewed engine design (senior-engineer reviewed the tempo source in NATIVE-builtin-fx-delay-reverb-chorus).

## Follow-ups
None required. The editors that expose Sync (3589h / 3589i) are already queued.

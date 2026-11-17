# R12b-strip-sidechain-routing report
Agent: claude-opus
Result: partial (cp1 + cp2 core done and committed; cp2 remainder + cp3 UI in follow-up planning/queue/3712aab-R12b-strip-sidechain-finish.md, review planning/queue/3712aab1-UIREVIEW-R12b-strip-sidechain-finish.md)

## Journey status
Music Studio mix journey: no regression (no UI change yet; existing graphs serialise byte-equal, no key = no protocol 31 requirement). Sidechain ducking is engine-complete but not yet reachable from the UI (keyFrom has no picker yet), so it stays dark until 3712aab cp2.

## What and why
Touched modules: src/shared/music (keyRouting.ts new; model.ts, mixer.ts, trackPresets.ts, trackTransfer.ts), src/shared/audioGraph.ts, audioPlayback.ts, audioInserts.ts, audioProtocol.ts, native/audio-service (RtEngine.h, Pdc.h, Main.cpp, rt_test.cpp, pdc_test.cpp).
- cp1 (c80801fa2): `MusicInsert.keyFrom` (compressor/gate) = the source track's post-fader signal. keyRouting.ts: keyEdges plays only valid keys (existing source, not self/master/folder, no loop with outputs/sends/earlier keys), droppedKeyEdges lists the rest (kept in the file, never refuse a load), keyFromProblem guards a NEW/changed key in setInserts, feedsReachWithKeys joins the send/output loop checks, withoutKey strips keys from strip presets and cross-project track transfers. removeTrack clears keys pointing at it in the same step (one undo). mixOrder orders key sources first. GraphInsert.key = earlier graph index (kinds 4/6, never master), written only when set; insertOnlyChanges sends the whole graph on any key change and setInsert never carries a key. requiredVersion -> 31 only for a graph with a key.
- cp2 (903d3b7b1): protocol 31 native + TS. setGraph validates keys (earlier track, comp/gate), forces the source onto the routed path, builds Track::keyIn/keyOut (separate from inputs/hasInput), allocates one stereo kMaxBlock buffer pair per edge per graph (none when nothing is keyed), level(keyed) = level(source) + 1. PDC: key delay = A(t) + built-in look-ahead before the keyed position - out(s); a late key raises A(t) of the keyed track (own sources then go through ringSrc even without a bus input); key delays are folded into the source's ringPost size. Serial: keys copied right after the source renders (the scratch NodeOut is reused). Parallel: the keyed node fills its keys from the finished source node / ring (DelayRing::read is const). Chain::process gets the KeyIn array at both call sites; runChainAutomated offsets keys per grid cell.

## Tests (real output)
- test/stripSidechainKey.test.ts 7/7; with builtinFxWiring/audioInserts/audioInsertsCompat/trackPresets/trackTransfer/audioGraph: "tests 70, pass 70, fail 0".
- audioProtocol*, musicMixer, musicModel suites: all dots pass. After the 31 bump: audioProtocolV2/stripStereoMode/spaceMeasure/pluginStateProtocol/pluginSlotProtocol/automationWire/asioDevices/audioInserts/stripSidechainKey/audioProtocol: all pass.
- npm run typecheck: clean (twice).
- npm run build:native: ok. npm run test:pdc: "all PDC tests passed". npm run test:rt: "ALL PASSED" (0/1/3 engine workers). New fixture output: "music -36.99 dB before the voice, -56.64 dB under it: ducked 19.65 dB"; "limiter on the source / before the keyed compressor, 0 and 3 workers: max |diff| 0 (one sample off: 0.00261)"; "swap with the same key edge: music vs no swap max |diff| 0".
- First test:rt run: 3 FAILED, all the swap check; cause 1 was my fixture (centre-panned pad leaking into the music channel), cause 2 the live swap crossfades from the dry outgoing graph (existing behaviour for all chains), so the fixture now uses a cut swap and requires exact equality.
- NOT run: full npm test, npm run build, full npm run test:native, keyed RT soak (moved to 3712aab cp1).

## Deviations
- Version-pin edits outside Owns: test/audioProtocolV2, stripStereoMode, spaceMeasure, pluginStateProtocol, pluginSlotProtocol, automationWire, asioDevices (each pins PROTOCOL_VERSION; required by the bump).
- docs/MAP.md: dirty on entry (not this task) and docs:map:check reports it stale; not regenerated/committed here (dirty-on-entry rule). Follow-up regenerates it.
- planning/CODEX-TASK.md is gitignored for add; STATE updated in the file only.

## Not done (in 3712aab)
Automated keyed chain fixture (cells), stem render fixture, full test:native, keyed RT soak, UI picker + key mark + undo, harness check with measured export duck, help pages + real shots, 7-theme review.

## Commits
c80801fa2 (cp1), 903d3b7b1 (cp2)

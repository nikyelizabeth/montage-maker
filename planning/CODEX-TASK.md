## STATE (updated 2026-11-18 by claude-opus)
Last commit: 8e4742b50 1.6.11 audio: NATIVE-builtin-fx-tempo-map-wiring (done 2026-11-13; this run was a re-promoted duplicate)
Done: 1, 2, 3, 4
Next action: none — task done; runner takes the next queue file.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: NATIVE-builtin-fx-tempo-map-wiring
Release: 1.6.11
Lane: A
Size: small
Depends: NATIVE-builtin-fx-delay-reverb-chorus
Owns: native/audio-service/src/Main.cpp (parseGraph `tempo` field, kProtocolVersion), src/shared/audioGraph.ts, src/shared/audioProtocol.ts, src/shared/music/ (graph builder: project tempo map -> graph tempo), test/
Must-not-touch: native/audio-service/src/Dsp.h processors (done), renderer UI (3589h/3589i), native/third_party
Tests: typecheck; test/audioInserts*.test.ts, test/builtinFxWiring.test.ts, test/audioProtocolV2.test.ts; `npm run test:native` (audioRenderNative); full npm test + build before the last commit

## Goal
Make the tempo-synced delay and the chorus/flanger rate sync follow the PROJECT tempo map live and in export. The engine side landed in NATIVE-builtin-fx-delay-reverb-chorus: `mmrt::GraphSpec::tempo` / `Graph::tempo` (vector of `mmdsp::TempoSeg { int64 sample; double bpm }`, strictly increasing, 20..999 BPM, <= 4096, validated by `Controller::setGraph`), read by `Fx::delay` / `Fx::modulation` per frame at pos0 - lag. Today nothing fills it, so synced inserts fall back to their manual time/rate.

## Checkpoints
1. Protocol 24: graph JSON field `tempo: [[timelineSample, bpm], ...]` parsed in Main.cpp parseGraph (same rules as setGraph) and validated in `validateGraphDescription`; insert kinds 12/13 (chorus, flanger) and a graph with `tempo` need protocol 24 (field-level in `requiredVersion`, like BUILTIN_FX_V2_PROTOCOL). Update the PROTOCOL_VERSION asserts in test/asioDevices, audioProtocolV2, automationWire. Done when: an old-version service never gets kind 12/13 or `tempo`; validator tests refuse unsorted / out-of-range / oversize maps.
2. Graph builder: the music section's tempo map (the same source as the metronome clicks) is converted to `tempo` segments in timeline samples (exact sample positions of each tempo change, same conversion as the clicks). Done when: a unit test shows a 120 -> 90 BPM project produces [[0,120],[S,90]] with S = the click planner's sample for that bar.
3. Service live == export: test/native/audioRenderNative.test.ts renders a project with a synced 1/8 delay and a tempo change through the service (live session) and the offline render; outputs identical and the echo at 250.0 ms / 333.33 ms (+-1 sample). Also one chorus and one flanger insert live == export.
4. Report planning/reports/NATIVE-builtin-fx-tempo-map-wiring.md, HANDOFF/CHECKLIST if a stage step completes.

## Manager decisions (made by claude-opus in NATIVE-builtin-fx-delay-reverb-chorus)
- No tempo map = synced inserts use the manual time / rate (senior-engineer review: never a silent 120 BPM fallback).
- Lookup at pos0 - lag (content alignment, same as automation lanes); master chain uses the current graph's map.
- Chorus and flanger are two types (12, 13) as the approved G4 format note says, not one `modulation` type with a mode; 10/11 stay reserved and are refused by the TS validators.
- Chorus, flanger and the 8 new presets (v2) stay out of the insert menu until the editors (3589h / 3589i).

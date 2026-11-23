# IMM-objects-native-ui

Agent: Claude
Lane: A
Result: partial (checkpoint 1 done; 2-5 moved to planning/queue/2350a10c-IMM-objects-native-ui-b.md)

## Journey status
No user-visible change. Object lanes are inert data until the renderer exists; stereo and object-free projects are untouched.

## What / why
Checkpoint 1: `src/shared/music/automation.ts` gains `OBJECT_AUTOMATION_PROPS` (`objectAzimuth|Elevation|Distance|Size|Gain`), added to `AUTOMATION_PROPS`, range 0..1 via `automationRange`, `isObjectAutomationProp`. Target is the object id (existing id validation). New `test/objectAudioLanes.test.ts` (2 tests): lanes validate and are 0..1; lane value at sample boundaries 0/1/24000/47999/48000 feeds `objectWithLanes` and gives the expected polar values.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/objectAudioLanes.test.ts test/objectAudio.test.ts test/surroundLanes.test.ts`: tests 14, pass 14, fail 0.
- `npm run typecheck`: clean.
- Not run: full npm test, build:native, hw.ps1 native, qaUi suite (no UI/command change yet; harness paused).

## Codex decisions
- Object lanes need no `param` field; target = object id.
- Not added to `SNAPSHOT_KINDS`/wire yet: that belongs with the protocol bump (checkpoint 2) so no lane can reach native before a renderer exists.

## Patent / spatial DSP note
No new DSP in this commit; the law is the shared constant-power pairwise panner (see IMM-objects report).

## Not done
Checkpoints 2-5 (protocol/graph, native ObjectRenderer.h, ObjectPanner UI, full QA). Follow-up: planning/queue/2350a10c-IMM-objects-native-ui-b.md.

## Manager: delete
None.

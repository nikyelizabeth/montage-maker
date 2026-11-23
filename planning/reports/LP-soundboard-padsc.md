# LP-soundboard-padsc
Agent: Claude
Result: partial (checkpoints 1-4 done at port/contract level; real device/audio/mixer adapters in 2250a13d)

## What
- `src/shared/live/soundboardRuntime.ts`: `createStoragePadStore` (profile-scoped, validated on load by the controller, bad JSON -> empty), `createFacadePlayer` over `AudioPathFacade` (queue-only, handle map, stop by pad), `createMidiPadInput` (raw bytes -> `midiBytesToPadEvent` -> controller, global), `sinksForSession` (marker/replay/scene/mute -> live session), `applyDuckPlan` (duck plan -> mixer `addInsert`).
- `SoundboardPanel.tsx` now runs on the controller: loads/saves the pad set per `profileId`, takes an optional `player` (absent = silent, no fake playback), `locked` and unmount call `stopAll`. LiveWorkspace.tsx unchanged.
- Test: `test/live-soundboard-bind.test.ts` (4 tests).

## Tests (real output)
- `npm run typecheck`: clean.
- soundboard tests (bind + runtime + base): 19 pass, 0 fail.
- UI gate (item 8): 113 pass, 0 fail.
- Harness paused (no app screenshots).

## Not done / follow-up
- The real `AudioPathFacade` implementation, the Electron main MIDI input subscription calling `createMidiPadInput`, passing `player`/`profileId` from LiveWorkspace, and the mixer `addInsert` adapter are not wired. Follow-up: planning/queue/2250a13d-LP-soundboard-padsd.md.
- Pad macros do not yet stop on session end beyond lock/unmount.

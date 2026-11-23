# MX-racksd3 report
Agent: Claude
Result: done (checkpoint 2 stops at the request shape: needs-native)

## What
- CP1: `pluginStateProtocol.ts` and `pluginEditorProtocol.ts` now accept slots `RACK_SLOT_MIN..MAX_HOSTED_SLOTS-1` (-4..3) for requests and events. Any negative slot (`isInstrumentSlot`) is refused on `@master`. -5 is refused.
- CP2: added `rackParamSends()` and `RackParamSend` to `src/shared/music/rackWire.ts`. It folds `foldRackMacros().params` of the previous and next rack and returns one `{track, slot: -1-k, id, value}` per changed `pluginParam` target whose layer's plugin is running. Layer-gain macros are not included.
- NEEDS-NATIVE: the audio service has no immediate plugin-parameter-set request (only automation lanes in the graph), so `audioPlaybackIpc.ts` does not send these yet. Once the service adds the request, main sends exactly this list. Native was not touched. Native `Main.cpp` state/editor slot ranges were not checked or changed here and may still need to accept -2..-4.

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/music-racks-state.test.ts` (new): 3 pass. Rack, state, editor and param tests together: 20 pass, 0 fail.
- Full `npm test`: tests 7439, pass 7427, fail 0, skipped 12.
- `npm run docs:map`: regenerated `docs/MAP.md`.

## Follow-ups
- Native: accept slots -2..-4 in pluginState/pluginEditor handlers, and add a parameter-set request, then wire `rackParamSends` in `audioPlaybackIpc.ts`.

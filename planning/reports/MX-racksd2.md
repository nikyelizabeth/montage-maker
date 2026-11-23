# MX-racksd2: app wiring for instrument racks
Agent: Claude
Result: done

## What
The main process now plays a stored `track.rack` (protocol 42, no bump):
- `src/shared/music/rackWire.ts` (new, pure): `trackRack`, `rackWire` (compileRackSnapshot -> `WireRack`, layers whose slot is not running pass through, validated with `validWireRackSnapshot`), `rackSnapshotOf`.
- `src/shared/plugins/slotPlan.ts` `hostedSlots`: a track with a readable rack hosts its first 4 plugin slots (list order) at service slots `-1 - k`; later slots get the hosted-limit notice, non-instrument plugins a new rack notice. Tracks without a rack keep today's mapping.
- `src/main/audioPluginSlots.ts`: `rackSlots(chain)`; failure text / instrument wording use `isInstrumentSlot` (slot < 0).
- `src/main/instrumentLive.ts`: `SamplerSources.rack?`; `attachSamplers` sends a rack track as `{ id, track, rack }` (checked before plugin/sampler/voice); `rackOnlyChanges` + `LiveInstruments.rackSet`.
- `src/main/audioPlaybackIpc.ts`: `rackOf` feeds the live, render and bounce `SamplerSources` (same path = preview and export agree); a rack-only section change sends one `rackSet` per track and skips the full sync (host not re-prepared). Needs service protocol >= 42.
- docs/MAP.md regenerated.

## Checkpoints
1. slot mapping: test "a 2-slot rack hosts its plugins at slots -1 and -2" (plain track unchanged). Done.
2. prepare/render shape: test attachSamplers rack vs no-rack (no-rack output deep-equals input). Done.
3. macro edit = one `rackSet`, no re-prepare: test "a macro change is one rackSet...". Done.
4. Export = preview: live, render and bounce all build tracks through `attachSamplers` with the same `rackOf`; the native proof (offline floatHash = live) is test/native/rackServiceNative.test.ts, rerun below. A live app run is not possible (harness paused).

## Tests (real output)
- `npm run typecheck`: exit 0.
- `node --import ./test/ts-hooks.mjs --test test/music-racks-app.test.ts`: 5 pass, 0 fail.
- music-racks-* (4 files) + native/rackServiceNative + pluginSlotProtocol + instrumentLive + pluginSlotActions: tests 42, pass 42, fail 0.
- full `npm test`: tests 7432, pass 7420, fail 0, skipped 12.
- No UI changed (qaUi set not needed); harness paused.

## Deferred risks
- Rack plugin state restore / editor open for slots -2..-4: `pluginState*`/`pluginEditor*` validators still accept only slot >= -1, so saved state of rack plugins 2-4 is not restored and their editors cannot open. Follow-up needed (validators + native check).
- Macro `pluginParam` targets are not sent (rackSet carries layer gains only); a plugin-parameter send path is a follow-up.
- A rack whose plugins are none running plays the built-in voice as before (not silence).

## Manager: delete
none

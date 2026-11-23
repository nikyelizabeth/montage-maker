## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (MX-racksc cp1 native rack source)
Done: cp1 native RackInstrumentSource + addRack + native test (partial)
Next action: queue/2300a11d-MX-racksd-service-ui-proof.md (service wiring, macro fold, UI, proof)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: MX-racksc
Release: 1.8.7
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: MX-racksb
Owns: native/audio-service/src/SourceHost.h + Main.cpp rack wiring (RackSnapshot POD only; RackRoute.h exists); src/renderer Music rack UI only (components/music/Rack*.tsx); src/renderer/src/store/musicEdits.ts rack helper; test/music-racks*.test.ts; native tests; docs/MAP.md if regenerated; planning/reports/MX-racksc.md
Must-not-touch: clip-launcher/expression/tempo/effects-editor files owned by other MX-*; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; second instrument host process; RT alloc/lock; committing plugin SDKs
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/music-racks*.test.ts test/rackRouteNative.test.ts test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts; native via planning/hw.ps1; full npm test + build:native before final
Patent: record in report

# Goal
Finish MX-racksb. DONE already: pure model + `setRack` (MX-racks); native `native/audio-service/src/RackRoute.h` (route + Voices, POD, mm-rack-route-test) with TS parity tests (test/music-racks-runtime.test.ts, test/rackRouteNative.test.ts); macro fold -> snapshot gains/params proven in TS.

# Checkpoints
1. Wire RackRoute.h into the SourceHost: a track with a rack and several hosted plugin instruments (today `addPlugin` = one PluginInstrumentSource per track) must route each note-on to the matching layers' slots at the routed gain and respect the voice cap. Design question first (senior-engineer, once): either one source fanning events to the slots' HandoffClients with per-layer gain applied on the summed output, or linked bus sources per layer. Snapshot is published through the existing graph path (control thread builds it from compileRackSnapshot; callback only reads). Done when a native test renders two layers with a key split and matches the TS routing; mm-rt-test passes.
2. Control-plane macro fold: macro change sends layer gains + plugin params through the existing parameter path (no new mailbox). Done when a native/service test shows macro 0 / 0.5 / 1 values arrive.
3. UI (musicStudio flag only): Rack panel in the instrument track inspector (shared ui components; layers, key/velocity ranges, fade, gain, bypass, macros + target pick, voice cap + policy; pass-through notices); each edit = one `setRack` through musicEdits, undo label "Change rack". Done when component test + qaUi tests pass.
4. Proof: protected project save/reopen has no plaintext rack (canary); an older save without `rack` is byte-identical; offline export uses the same routing and agrees with preview on a fixture. Full npm test + build:native, MAP regenerate, report; UIREVIEW-MX-effects-racks stays in queue-hold.

# Manager decisions (already made)
- Rack stored as optional `track.rack`, MUSIC_VERSION stays 1; unreadable blob kept and bypassed via `readRack`.
- `deviceRef` = id of an entry of the same track's `pluginSlots`; layers past slot 3 (`RACK_HOSTED_LIMIT`) pass through with `RACK_OVERFLOW_NOTICE`.
- Voice policy `dropOldest` (default) or `dropNewest`; macros are the rack's own.
- Track types: INSTRUMENT_HOST_TRACK_TYPES and `audio`.
- (MX-racksb) native routing semantics live in RackRoute.h and are pinned to rack.ts by identical case tables in both tests; change both together.

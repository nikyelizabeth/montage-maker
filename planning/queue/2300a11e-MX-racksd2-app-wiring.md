# Task

Status: ready
Id: MX-racksd2
Release: 1.8.7
Lane: A
Model: opus
Agents: claude
Size: medium
Overlap-ok: yes
Depends: MX-racksd
Owns: src/main/instrumentLive.ts (rack tracks only); src/main/audioPluginSlots.ts + src/shared/plugins/slotPlan.ts (rack slot mapping only); src/main/audioService protocol types; src/renderer/src/store (rack macro -> rackSet); test/music-racks*.test.ts; docs/MAP.md; planning/reports/MX-racksd2.md
Must-not-touch: native audio-service (done in MX-racksd); docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/music-racks*.test.ts test/native/rackServiceNative.test.ts test/pluginSlotProtocol.test.ts; full npm test before last commit

# Goal
MX-racksd delivered the native service side (rack instrument track in instrumentPrepare/renderOffline, rack plugin slots -1..-4, rackSet) and the Rack panel. The app (main process) does not yet send them: a stored `track.rack` is edited but not played.

# Checkpoints
1. Slot mapping: for a track with a readable rack, the track's pluginSlots named by layers (first 4) are added with `pluginSlotAdd` at slot -1 - k (rack slot k = index in pluginSlots order, same as compileRackSnapshot slotIds) instead of effect slots. Done when a unit test shows the planned requests for a 2-slot rack.
2. instrumentPrepare/renderOffline: send `rack: { slots, snapshot: compileRackSnapshot(...).snapshot }` for rack tracks; tracks without a rack are byte-identical to today. Done when a plan test shows both shapes.
3. Macro/rack edits send `rackSet {track, snapshot}` (no re-prepare). Done when a test shows a macro change produces one rackSet.
4. Export agrees with preview on a fixture (offline floatHash = live) through the app path; full npm test; MAP regenerate; report.

# Manager decisions (already made)
- Rack stored as optional `track.rack`, MUSIC_VERSION stays 1; unreadable rack bypassed.
- Rack slot k = plugin slot -1 - k; protocol 42, no bump; layers past 4 pass through.
- Pass-through layers stay silent in the native rack.

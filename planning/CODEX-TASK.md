## STATE (updated 2026-11-23 by Claude)
Last commit: 96eaae0b2 MX-racksd2 app wiring (fix commit follows)
Done: cp1-cp3 (slot mapping, prepare/render rack, rackSet); autocheck typecheck fix (test/music-racks-app.test.ts implicit any)
Next action: cp4 export-vs-preview agreement on a fixture, then full npm test, MAP regenerate, report planning/reports/MX-racksd2.md
Failing: none (typecheck exit 0, music-racks-app 5/5)
Files in progress (uncommitted): none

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


## Runner automatic check FAILED (2026-11-23T05:43:33)
After commit(s) 834aa5f..96eaae0: typecheck exit 1, lint:boundaries exit 0. Log: planning/logs/autocheck-A-20261123-054323.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.


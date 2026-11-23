## STATE (updated 2026-11-23 by Claude; autocheck typecheck re-run exit 0, task closed)
Last commit: see git log (typecheck fix for music-racks-protected.test.ts; autocheck failure resolved, typecheck exit 0)
Done: cp1-cp4 (service wiring, rackSet, RackPanel UI, protected/older-save proof); full npm test 7427 cases 0 failures
Next action: app-side wiring in follow-up 2300a11e (MX-racksd2)
Failing: none
Files in progress (uncommitted): none of mine (tree has unrelated pre-existing edits: nodeEdit.ts, styles.css, test/ui/baselines, planning/*)

# Task

Status: done
Id: MX-racksd
Release: 1.8.7
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: MX-racksc
Owns: native/audio-service/src/Main.cpp rack wiring (instrumentPrepare rack tracks, rackSet message); native/audio-service/src/SourceHost.h (RackInstrumentSource only); src/main/audioService protocol types for rack; src/renderer Music rack UI only (components/music/Rack*.tsx); src/renderer/src/store/musicEdits.ts rack helper; test/music-racks*.test.ts; native tests; docs/MAP.md if regenerated; planning/reports/MX-racksd.md
Must-not-touch: clip-launcher/expression/tempo/effects-editor files owned by other MX-*; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; second instrument host process; RT alloc/lock; committing plugin SDKs
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/music-racks*.test.ts test/rackRouteNative.test.ts test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts; native via planning/hw.ps1 (test/native/rackInstrumentNative.test.ts); full npm test + build:native before final
Patent: record in report

# Goal
Finish MX-racksc. DONE (MX-racksc cp1 core): `RackInstrumentSource` in SourceHost.h (one track source fanning notes to up to 4 hosted `PluginInstrumentSource` kids per `mmrack::Snapshot`; zone fade -> forwarded velocity; layer gain = output gain of the slot with a 1-block ramp; voice cap steals with note-offs to every kid; snapshot via lock-free triple buffer `publish()`), `SourceHost::addRack`, `test/rack_instrument_test.cpp` + `test/native/rackInstrumentNative.test.ts` (key split 0.25 / 0.125 / 0.375, gain 0 / 0.5 / 1 -> 0 / 0.125 / 0.25, cap 1 steals, unrouted silent: all pass over two real stub instruments).

# Checkpoints
1. Service wiring: `instrumentPrepare` track entry `rack: { slots: [...], snapshot }` builds the rack with one link per slot (Main.cpp PluginSlots `linkFor`), live and offline (`OfflineSourceFeed::Track` gets `rackLinks`); new `rackSet {track, snapshot}` request publishes a snapshot (control thread). Pass-through layers/overflow stay silent here. Done when a service-level test (like pluginInstrumentNative live paced test) captures 0.25 / 0.125 on a key split with two plugin slots, and offline render equals live output (same floatHash) on the same fixture.
2. Control-plane macro fold: renderer/main calls `compileRackSnapshot` and sends `rackSet` on a macro change (existing parameter path, no new mailbox). Done when a service test shows macro 0 / 0.5 / 1 values arriving.
3. UI (musicStudio flag only): Rack panel in the instrument track inspector (shared ui components; layers, key/velocity ranges, fade, gain, bypass, macros + target pick, voice cap + policy; pass-through notices); each edit = one `setRack` through musicEdits, undo label "Change rack". Done when component test + qaUi tests pass (run the UI test command from AGENT-PROMPT item 8).
4. Proof: protected project save/reopen has no plaintext rack (canary); an older save without `rack` is byte-identical; offline export agrees with preview on a fixture. Full npm test + build:native, MAP regenerate, report; UIREVIEW-MX-effects-racks stays in queue-hold.

# Manager decisions (already made)
- Rack stored as optional `track.rack`, MUSIC_VERSION stays 1; unreadable blob kept and bypassed via `readRack`.
- `deviceRef` = id of an entry of the same track's `pluginSlots`; layers past slot 3 (`RACK_HOSTED_LIMIT`) pass through with `RACK_OVERFLOW_NOTICE`.
- Voice policy `dropOldest` (default) or `dropNewest`; macros are the rack's own.
- Track types: INSTRUMENT_HOST_TRACK_TYPES and `audio`.
- Native routing semantics live in RackRoute.h, pinned to rack.ts by identical case tables; change both together.
- (MX-racksc design, decided without senior-engineer: one fan-out source, not linked bus sources, because the track keeps a single mailbox/instrument slot and the existing dispatch.) Zone fade scales note-on velocity; layer gain is the slot's output gain (first non-pass-through layer naming the slot); note-offs/CC/bend broadcast to every kid; steals send note-off for the stolen key to every kid.


## Runner automatic check FAILED (2026-11-23T05:34:41)
After commit(s) 0f1da46..f0fca68: typecheck exit 1, lint:boundaries exit 0. Log: planning/logs/autocheck-A-20261123-053439.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.


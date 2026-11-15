Status: ready
Overlap-ok: yes (1.6.12 audio/native work)
Model: opus
Agents: claude-opus
Id: R12b-EP2-follower-effect-targets
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-EP2-modulation-follower-engine
Owns: native/audio-service/src/RtEngine.h, native/audio-service/src/Main.cpp, native/audio-service/test/rt_test.cpp, src/shared/audioGraph.ts, src/shared/audioProtocol.ts, src/shared/audioPlayback.ts, src/shared/music/modulat*, src/shared/music/stemsKey.ts, src/renderer/**/music/**/modulat*, test/**/modulat*, test/**/follower*, docs/help/music/modulation*, planning/reports/R12b-EP2-follower-effect-targets.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; src/shared/automation/** (SECREVIEW); GPL SDKs
Patent: none known
Tests: npm run typecheck; test/modulation*.test.ts; test/follower*.test.ts; npm run test:rt at 0/1/3 workers; full npm test + npm run build before the last commit

## STATE (updated 2026-11-15 by claude-opus)
Last commit: (this commit) cp1+cp2 engine + wire
Done: cp1 (insert dry/wet + parameter targets, engine + protocol 34 wire), cp2 (master volume / master insert targets)
Next action: cp3 stems (stemsKey: follower source key-only in a stem without it), then cp4 control plane (engineFollowers insert/master targets, sectionToGraph pos/param/min/max/log + masterFollow, dialog targets, help).
Failing: none (automationWire 'engine session' timing test failed once under parallel load, passes alone)
Files in progress (uncommitted): none

# Goal
Follow-up of R12b-EP2-modulation-follower-engine (report planning/reports/R12b-EP2-modulation-follower-engine.md; design
section there): extend the engine audio follower beyond track volume / pan, and keep stems faithful.

## Checkpoints
1. Built-in effect targets (insertMix / insertParam): the follower value joins the built-in chain's 64-sample parameter grid
   (kInsertAutoGrid) with the same combine rule; wire = `follow.prop` 2 insertMix / 3 insertParam + `pos` / `param` (new
   protocol version, field-level). Done when rt_test shows a follower opening a filter (insertParam) bit-identical at
   64/128/333/480 blocks and 0/1/3 workers, offline == real-time, no allocation.
2. Master volume as a follower target (all tracks are earlier than the master). Done when rt_test ducks the master from a
   track with the same checks.
3. Stems: a stem render that leaves the follower source out still plays the follower movement (stemsKey: play the source
   key-only, as sidechain keys do). Done when a stem test shows the ducked target in its stem equals the full mix's target.
4. Control plane + help: notices updated, dialog offers the new targets, help Limits updated, offline help regenerated.
Plugin parameter targets stay out (plugin parameter queue timing needs its own design + senior-engineer review).

## Manager decisions (carried over)
- Follower source must be an EARLIER track (mix order), like sidechain keys; detection once per block per edge; envelope
  handed over on graph swaps; play-from-stop / locate reset the envelope (live == offline).
- Combine rule clamp(lo, hi, centre + sum depth * response(out)); folded drivers' lane is clamped first, then the follower
  adds (documented deviation).
- Level mapping -60..0 dBFS -> 0..1 on a 32-sample content grid (peak detector).

# R12b-EP2-follower-effect-targets
Agent: claude-opus
Result: done

## Journey status
Music Studio mixing: "make a pad duck under the kick" already worked (volume / pan). Now also possible end to end, without a
workaround: "open a filter with the drums" (follower on a built-in filter Frequency), "fade an effect in with a track"
(dry/wet), "duck the whole mix" (master volume / master effect), and exporting stems keeps the follower movement when the
source track is not in the stem. No passing journey stage regressed (full npm test 0 fail).

## What / why
- cp1 engine (RtEngine.h): a follower edge may target a built-in insert's dry/wet (prop 2, `pos`) or parameter (prop 3,
  `pos` / `param`, range `nmin..nmax`, `logScale`). `runChainAutomated` now also runs for a node that has insert followers
  (with or without lanes): per 64-sample chain grid cell the centre is the lane value (if the parameter has a lane) or the
  chain's live value (the insert's atomic, so an editor change during playback is the new centre), normalised linear or log,
  then `clamp(lo, hi, centre + sum depth * response(out))` and back to the parameter's unit. Several edges on one target are
  summed once. Lane-present masks are kept apart from follower bits (a follower value never becomes the next cell's centre).
- cp2 master: `Graph::masterFollow` (volume prop 0, master insert 2 / 3; any track as source). Detection exactly once per
  block per edge: serial path via `followOut` entries with target -1, parallel path after all levels finished
  (`mixParallel`). Master volume applies in the master loop on the master content timeline (`mpos0`), only while playing
  (like master lanes); master insert followers go through the same chain grid. `carryFollowers` matches edges by target
  (`FollowEdge::sameTarget`: prop + pos + param) for tracks and the master.
- Validation: `followSpecError` (prop <= 3, no master pan, pos < kMaxInserts, param < kParams, finite range min < max within
  kInsertParamBound, log needs min > 0); master sources any existing track; total cap 64 includes master edges.
- Wire: protocol 34, field-level (`FOLLOWER_TARGETS_PROTOCOL`): only a graph with an insert follower or `masterFollow` needs
  it; plain volume / pan followers still need 33. Main.cpp `parseFollow` shared by track `follow` and graph `masterFollow`
  (insert fields present exactly when the prop needs them). audioGraph.ts mirrors the rules; build/serialize write the new
  fields only when present (older graphs byte-equal).
- cp3 stems: `followerEdges` (modulation.ts) gives source -> target pairs of enabled followers; `stemKeyPlan` treats them like
  sidechain keys (target playing in the stem, or the master which every stem plays through, keeps its source key-only:
  soloed, no output, no sends out of the set).
- cp4 control plane + UI: `engineFollowers` passes insertMix / insertParam (position, parameter index, spec min/max/log) and
  master volume / master inserts; plugin targets and master pan keep a notice (text updated), a choice / switch parameter
  gets `followerChoice`. `sectionToGraph` writes `follow` with the insert fields and `masterFollow`. Shared predicate
  `followerCanTarget` drives the dialog's Modulate list (no plugin, no master pan, no choice parameter). Help page
  (description, Limits, stems line) updated, offline help regenerated.

## Commits
- 81de0e566 cp1+cp2: engine + protocol 34 wire + rt_test.
- (final commit) cp3+cp4: stems, control plane, dialog, help, report.

## Tests (real output)
- `npm run test:rt` (rebuilt with `npm run build:native`), each worker count 0/1/3:
  - `low pass cutoff: pad -134.94 dB between bursts (no follower -134.94), -22.99 dB under a burst (no follower -134.95)`
  - `low pass dry/wet: pad -23.01 dB between bursts (no follower -23.01), -51.11 dB under a burst (no follower -22.99)`
  - `master volume: pad -23.01 dB between bursts (no follower -23.01), -82.99 dB under a burst (no follower -22.99)`
  - each target: `offline vs real-time max |diff| 0`, `pad stem vs full mix max |diff| 0, kick leak on the left 6.99e-18`
    (6.12e-18 for dry/wet and master), `cut swap during a burst max |diff| 0`; block sizes 64/128/333/480 and 1/3 workers
    bit-identical, no allocation (CHECKs); validation refusals checked. Final line: `ALL PASSED`.
  - First run of the new test failed only my own threshold for dry/wet (expected > 60 dB; a follower output of ~0.97 leaves
    3 % dry = ~30 dB): threshold set to 25 dB with the reason in the test.
- followerWire + version pins (audioProtocolV2, asioDevices, automationWire, pluginSlotProtocol, pluginStateProtocol,
  spaceMeasure, stripDeEsser): 63 tests, 62 pass, 1 fail = automationWire "engine session: throttled ..." (timing, under 8
  files in parallel); `node --test test/automationWire.test.ts` alone: 5/5 pass. Not touched by this change.
- modulationFollower + modulation + modulationEngine + modulationOverlay + followerWire + modulationFollowerDialog: after
  updating two expectations (dialog now lists Master · Volume; master pan used for the "not followed" notice, a missing plugin
  slot reports the slot notice first) 33/33 pass (modulationFollower + dialog re-run: 6/6).
- `npm run typecheck`: clean.
- Full `npm test`: `tests 5442`, `pass 5434`, `fail 0`, `skipped 8`.
- `npm run build`: ok.
- `npm run test:native`: not run (no plugin-host / device code changed; rt suite covers the engine change).

## In-app checks
- Not run. The visible change is the follower's Modulate list getting more entries (covered by the jsdom dialog test). The
  queued UI review 3712dbb1 (follower card) now also asks to review the longer list (note added to its Manager decisions).

## Deviations / decisions (claude-opus)
- Centre of an insert follower without a lane = the insert's live value in the engine (not a value baked into the graph), so a
  parameter edit during playback moves the centre without a graph swap. Live == offline is unchanged (an offline render
  reads the same chain values).
- Choice / switch parameters are not follower targets (a level has no meaningful position between steps); plain notice.
- Master pan does not exist; refused on the wire and in the dialog.
- Stems keep the source of every enabled follower with a playing target, including unplayable assignments (later source):
  it adds nothing to the stem file, only render work. Safest option (never a stem that differs from the mix).
- Same documented combine deviation as before: folded drivers' lane is clamped first, then the follower adds.
- No senior-engineer review: this extends the reviewed follower design inside the same engine paths (no new thread, IPC,
  allocation or state model); RT safety shown by the rt suite (no allocation, bit-identical at all block sizes / workers).
- Touched outside `Owns:` (needed, Overlap-ok task): six version-pin test files, docs/MAP.md, offline help, the UIREVIEW
  queue file note, test/modulationFollowerDialog.test.tsx expectation.

## Follow-ups
- Plugin parameter follower targets stay out (plugin parameter queue timing needs its own design + senior-engineer review),
  as the task states; not queued here.
- 3712dbb1 UIREVIEW (already queued) reviews the longer follower target list.

## Re-promotion note (2026-11-20, Agent: claude-opus)
The runner promoted this task again after completion. Verified, no code change:
- `git merge-base --is-ancestor 81de0e566 HEAD` and `... 67c764d6d HEAD`: both exit 0 (cp1+cp2, cp3+cp4 on develop).
- `node --import ./test/ts-hooks.mjs --test` on test/modulation*.test.ts + test/followerWire.test.ts: tests 58, pass 58, fail 0.
- `npm run typecheck`: clean.
- Entry tree was dirty (planning/app shots/checks, docs/HEALTH.md, docs/journeys/results); not touched, not committed.
Result: done (no new follow-up; the plugin-parameter target stays out of scope as the task states).

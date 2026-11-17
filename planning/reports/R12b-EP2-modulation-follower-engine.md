# R12b-EP2-modulation-follower-engine

Agent: claude-opus
Result: done

## Journey status
Music Studio mixing: "make a pad duck under the kick" is now possible end to end: Modulation dialog -> Audio follower
(Listens to Kick) -> Modulate Pad · Volume, depth negative -> live playback and mix export play the same ducking. No
journey stage regressed (full npm test green).

## What / why
- cp1 design (below) + senior-engineer review (2 blockers accepted and built).
- cp2 engine: RtEngine.h follower edges (Track::followIn/followOut, Graph::followMem, FollowState, followDetect,
  followSum, carryFollowers, followEpoch), buildSchedule counts follow edges, gainT/panT apply the combine rule, setGraph
  validates (earlier source, <= 8 per track, <= 64 per graph, value ranges) and forces the source onto the routed path;
  Main.cpp parses `follow`; protocol 33 (kProtocolVersion / PROTOCOL_VERSION / FOLLOWER_PROTOCOL).
- cp3 control plane + UI: `applyModulation` no longer folds followers; `engineFollowers` returns the playable ones as
  `followers` on the folded section (lo/hi = tightest with the folded drivers of the same target) and plain notices
  (followerSourceGone / Folder / Self / Order / Target, off); MOD_NOTICE.follower ("does not play yet") removed;
  `sectionToGraph` writes `follow` (earlier source only, <= 8); the Modulation dialog offers **Audio follower** (Listens to,
  Attack, Release; Modulate lists only track volume / pan); help page title, type table and Limits updated, offline help
  regenerated; docs/MAP.md regenerated.
- Small adjacent fix (same dialog, same journey): a new MIDI source / follower starts with a real source track (the empty
  id was refused by setModulation, so "Add modulator" with type MIDI source silently failed); with no fitting track the
  dialog says what to add first.

## Commits
- cp1+cp2: "R12b-EP2-modulation-follower-engine cp1+cp2: audio follower runs in the engine ..." (develop)
- cp3: final commit of this task (see `Output:` / git log).

## Tests (real output)
- `npm run test:rt` (mm-rt-test, suite at 0/1/3 workers): testFollower at each worker count:
  `pad -23.01 dB between bursts (no follower -23.01), -82.99 dB under a burst: ducked 60.00 dB`,
  `release tail 41300..41700: linear -64.41 dB, exp -43.44 dB`, `cut swap during a burst: pad vs no swap max |diff| 0`,
  blocks 64/128/333/480 and 1/3 workers bit-identical, offline == real-time (CHECKed), no allocation; `ALL PASSED`.
- `node --test test/followerWire.test.ts` + 7 version-pin files: 70/70.
- modulationFollower + modulation + modulationEngine + modulationOverlay: 27/27; modulationFollowerDialog (jsdom: adds a
  follower from the dialog, picks Pad · Volume, report has no notice, engine follower present): 1/1.
- `npm run typecheck`: clean. `npm run build`: ok.
- Full `npm test`: first run 5439 tests, 5430 pass, 1 fail (stripDeEsser pinned PROTOCOL_VERSION == 32; fixed to >= 32,
  7/7); final run `tests 5439, pass 5431, fail 0, skipped 8`.
- `npm run test:native`: 128 tests, 125 pass, 1 fail, 2 skipped: "CLAP unit in the real plugin host ... editor" (the same
  load flake the parent recorded); alone `test/native/clapHostNative.test.ts` 1/1 pass. Not related to this change.
- In-app harness: not run (the jsdom dialog check covers adding a follower; screenshots of the new card + a help image
  are in the queued UIREVIEW 3712dbb1).

## Deviations
- Touched outside `Owns:` (Overlap-ok task, needed for the wire): src/shared/audioGraph.ts, src/shared/audioPlayback.ts,
  version-pin tests (asioDevices, audioProtocolV2, automationWire, pluginSlotProtocol, pluginStateProtocol, spaceMeasure,
  stripDeEsser), docs/MAP.md, src/shared/offlineHelpPages.generated.ts.
- Follower targets limited to track volume / pan (Codex decision, reason in the design); effect / master targets and stem
  faithfulness -> follow-up 3712dbc.

## Follow-ups
- planning/queue/3712dbb1-UIREVIEW-R12b-EP2-modulation-follower-engine.md (UI review + harness shots + help image).
- planning/queue/3712dbc-R12b-EP2-follower-effect-targets.md (built-in effect + master targets, stems keep the source).

## cp1 design: the audio follower runs in the engine

### Scope decision (claude-opus)
- Engine follower targets in this task: track **volume** and **pan** (both evaluated per sample on the fader / pan path that
  already reads automation lanes). Effect parameters (plugin / built-in) and the master as follower targets get a
  plain-language notice ("An audio follower can drive a track's volume or pan for now.") and a follow-up task. Reason: each
  effect target has its own apply path (64-sample insert grid, plugin parameter queue); volume and pan cover the common
  ducking / pumping use and keep the RT change bounded.
- LFO / envelope / step / MIDI stay on the control plane fold (unchanged).

### Wire (protocol 33, field-level)
A `setGraph` track entry may carry `follow`: up to 8 entries
`{ from, prop, attack, release, bipolar, depth, curve, lo, hi }`
- `from`: graph index of an EARLIER track (same order rule as protocol 31 `key`); `prop` 0 volume, 1 pan;
- `attack` / `release`: seconds 0..30; `bipolar`: bool; `depth` -1..1; `curve` 0 linear / 1 exp / 2 log;
- `lo` / `hi`: 0..1 normalised clamp range (the tightest min/max of ALL drivers of that target, folded ones included).
A graph without followers never sends `follow`, so `requiredVersion` stays below 33 for every existing graph.
Graph-wide cap 64 follow entries.

### Control plane
`applyModulation` takes follower modulators out of the fold: for each assignment, a valid follower (enabled, source track
exists, is not the target, comes EARLIER in mix order, target is a track's volume or pan) is returned on the folded section
as `followers` (engine-only field, never stored); everything else gets a notice. Other drivers of the same target still
fold into its lane (clamped as today); the follower entry carries the target's tightest lo/hi. `sectionToGraph` maps
`followers` to `follow` entries (source id -> graph index; dropped when not earlier). The fader-only fast path must not
swallow a follower change (`faderOnlyChanges` compares the follower list too).

### Engine (RtEngine.h)
- `Track::FollowEdge { from, prop, aCoef, rCoef, bipolar, depth, curve, lo, hi, delay, FollowState* st }`; `Track::followIn`
  (edges this track evaluates) and `Track::followOut` (serial path: edges this source feeds). `Graph::followMem` owns the
  pre-allocated `FollowState` of every edge (setGraph; nothing allocated on the audio thread).
- A follow source is forced onto the routed path (like a key source: only it writes `NodeOut::postL/R`).
  `buildSchedule` counts follow edges like key edges (target level = source level + 1).
- Detection `followDetect(edge, src NodeOut, n, pos0 - src.autoPost)`: called exactly once per block per edge, serial path by
  the source right after it rendered (like `fillKey`), parallel path by the target node before `renderTrack` (source is in an
  earlier, finished level). Per sample: `x = max(|postL|, |postR|)`, cell peak `acc = max(acc, x)`. Cells are 32 samples on
  the source's CONTENT timeline (`content = playhead - autoPost`, floor division, so the grid never depends on block
  boundaries). At a cell end (`det` = cell peak): `env = det > env ? det + a (env - det) : det + r (env - det)` (double, a/r =
  exp(-32 / (sec * sr)), 0 for sec 0), then `u = clamp((20 log10 env + 60) / 60, 0, 1)` (dBFS -60..0 -> 0..1) is written to the
  edge's tagged ring as `E[k + 1]` (value valid from cell k + 1 on). A content jump (locate / loop wrap / start) keeps `env`,
  restarts the cell accumulator at the new content, and writes `E[floor(c0 / 32)] = u(env)`.
- Ring: `R = (kMaxPdc + kMaxBlock) / 32 + 4` entries of `{ int64 k, float u }` per edge (about 16 KB); lookup of a cell whose
  tag does not match uses 0 (only right after a jump with a PDC delay). Target lookup at its own content time
  (`playhead - autoPost` for volume, `- autoPre` for pan): `k = floor(c / 32)`, so a value only uses source samples before
  the target sample (causal, at most 32 samples of control latency) and block sizes 64/128/333/480 give identical output.
  PDC: source content runs `autoPost_t - autoPost_s` ahead; a negative difference (cannot happen with an earlier source on
  today's PDC plan, but checked) clamps to 0.
- Apply (per sample, only on tracks with `followIn`): `centre` = the lane value at that content time normalised (volume
  (dB + 60) / 84, pan (p + 1) / 2) or, without a lane, 0 dB / the static pan target; `v = clamp(lo, hi, centre + sum depth *
  response(out))`, `out = bipolar ? 2u - 1 : u`, response linear / x^2 / sqrt(x) with sign kept; back to dB / pan; the existing
  slew then runs as for automation. Nothing changes for a track without `followIn` (bit-exact).
- RT safety: no allocation, lock or wait; state lives in the graph (a graph swap starts followers from env 0: documented).

### senior-engineer review (sonnet, once, 2026-11-15): "proceed with changes"
Accepted and implemented:
- Blocker 1 (every edit's graph swap would restart the envelope): `Engine::carryFollowers` runs in the Swap handler on the
  audio thread and hands each incoming edge the state of the same edge (target slot, source slot, prop, coefficients) in the
  outgoing graph, re-priming the current cell with the held envelope (exact). rt_test: a cut swap during a burst = 0 diff.
- Blocker 2: detection is NOT guarded by `useInserts` (the dry outgoing graph of a crossfade keeps ducking with its own state).
- Reset rule for live == offline: `followEpoch` bumps on play-from-stop and locate, which zeroes the envelope; a loop wrap
  only restarts the cell (keeps the envelope).
- A ring miss returns the last written value (not 0); FollowState is `alignas(64)`; NaN / inf / > 1000 samples never enter
  the envelope; n == 0 guarded.
Documented, not changed: a muted / solo-silenced source has fader gain 0, so it stops ducking (the follower hears what is
heard from the source); the fader slew (256 samples) bounds how fast a duck can move; a follower source is forced onto the
routed path (same as a key source; about -140 dB different from the plain path, only its own output, never other tracks).
Deviation from the exact combine rule (documented): when a target also has folded (LFO / step / ...) drivers, the lane is
clamped first, then the follower adds and the result is clamped again.
Touched outside `Owns:` (needed for the wire, Overlap-ok task): src/shared/audioGraph.ts (GraphFollow + validation /
build / serialize), the six protocol-version pinning tests (+ negotiateVersion line in audioProtocolV2.test.ts).

### Tests planned
- rt_test fixture: track A kick-like bursts, track B steady tone, follower A -> B volume depth -1; B's level in dB at fixed
  positions (inside a burst = ducked, between bursts = released); block sizes 64/128/333/480 bit-identical; offline render ==
  real-time; parallel (1/3 workers) == serial; render() allocations 0.
- TS: wire validation + requiredVersion 33 only with `follow`; applyModulation leaves followers out of the fold and returns
  them; report notices (later/same source, effect target, master).

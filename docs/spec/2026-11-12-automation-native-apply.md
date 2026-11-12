# Automation snapshot: native apply (DAW-E7c design note)

Status: design for DAW-E7c cp2–cp3 (protocol + native apply). Inputs: `src/shared/music/automationSnapshot.ts` (DAW-E7b cp2,
TS half), `native/audio-service/src/RtEngine.h`, `PluginHandoff.h`, `OfflineRender.h`, `Pdc.h`.

## 1. Goal and rules
- The service plays the automation snapshot sample-accurately, with the same code live and offline.
- The audio thread only interpolates linearly or holds between breakpoints (`snapshotValueAt` semantics, in double). It never
  evaluates easing, tempo maps or project data, never allocates, locks, waits, does IO or IPC (RT rules unchanged).
- Lanes absent from the snapshot play the static value with the existing glide; nothing changes for projects without automation
  (plain graphs stay bit-exact: the automation code is skipped when a node has no lane).

## 2. Wire protocol (PROTOCOL_VERSION 20)
JSON frames are capped at 64 KiB (`MAX_JSON_BYTES`); a full snapshot (cap 262 144 points) is several MB of JSON, so it travels
in ordered parts:

```
{ type: 'setAutomation', id, gen, part, parts, lanes: [{ i, track, kind, pos?, param?, pts }] }
```
- `gen` = snapshot generation (from `buildAutomationSnapshot`), `part` 0..parts-1, `parts` <= 512.
- `track`: a graph track id, or `@master` (main maps the snapshot's `master`).
- `pos`: the plugin insert position (the service's `pluginSlot*` `slot` index, 0..3) for `pluginMix`/`pluginParam`; main maps the
  project slot id to it from its plugin-slot sync state. A lane whose slot is not loaded in the service is not sent.
- `i`: index of the lane in the whole snapshot. A lane's points may be split over consecutive parts: an entry with the same `i` as
  the last staged lane appends points (header must repeat identically); otherwise `i` must equal the staged lane count.
- Main validates the whole snapshot with `snapshotProblem` before splitting (pure `automationParts(snapshot, maxBytes)` in
  `src/shared/music/automationWire.ts`, unit-tested), then sends the parts in order on the existing audio channel.
- Service (control thread, Main.cpp): `part 0` resets the staging buffer; a part out of order, a different `gen` mid-stream, or
  any cap/shape violation drops the staging buffer and replies with an error. On the last part it validates the WHOLE snapshot
  again (same rules as `snapshotProblem`: caps, kinds, ids, whole increasing samples >= 0, finite values in range, hold 0/1,
  `pos` 0..3, plus: no duplicate (track, kind, pos, param) lane) and commits it. `gen` lower than the committed one = refused
  (`stale automation`); the same gen is accepted (re-send after a reconnect). An empty `lanes` list with `parts: 1` clears.
- Reply of the last part: `{ gen, lanes, applied, ignored }` (`ignored` = lanes the engine cannot play yet: master pan,
  `pluginParam` until cp4, instrument slots, unknown track ids).
- Sending: after every `setGraph`, and when the snapshot changes, throttled to <= 30 Hz (trailing edge, the newest wins; a
  send in flight is never interleaved with another: parts of two gens never mix).

## 3. Control side (Controller, control thread)
- `Controller::setAutomation(AutomationSpec)` keeps the id-keyed spec (`lastAutomation`) and publishes a resolved `Automation`
  object: lanes resolved to engine nodes (`model` slot of the track id, `kMaxTracks` for `@master`) and insert positions;
  unknown ids are dropped and counted. All storage (sample array `int64_t`, value array `double`, hold array `uint8_t`, lane
  table, per-node lookup tables `vol[node]`, `pan[node]`, `mix[node][pos]` = lane index or -1) is allocated here.
- Handoff: new `CmdType::Automation` with `Command::automation` (raw pointer, like `Graph*`). Applied at the start of the next
  block (`at = -1`). The object is immutable once pushed; `applied` is set by the audio thread when it became current.
- `setGraph` re-resolves `lastAutomation` against the new slot model and pushes the Automation command right AFTER the Swap
  command with the same `at` (the pending list is stable for equal times, so both apply at the same sample). Track slots can
  change only through setGraph, so the lane -> node mapping is never stale.
- Retirement: `owned` automation objects are freed by `reclaim()` once `applied` and not the engine's current one (same rule as
  graphs; the engine publishes `curAutoGen`). A queued, never-applied object is never freed.
- Offline: `renderOffline` copies the live Controller's `lastAutomation` into the render's private Controller right after its
  `setGraph`; the PDC re-publish in `prime()` re-resolves it like any setGraph. Same engine code = same output.

## 4. Audio thread
- `Engine::autoCur` (current Automation*) and a per-lane cursor array (`uint32_t`, kMaxAutoLanes = 256, engine-owned, reset when a
  new object is applied). The cursor is only a search hint: the value is always the pure function of the sample
  (`snapshotValueAt`), so seeks, loop wraps and a crossfade's outgoing graph (which evaluates the same lanes again) are exact.
  Forward steps from the cursor; binary search when the sample is before it or more than 8 points ahead.
- Each lane cursor is touched only by the node that owns the lane (DAW-MC2: one node renders on one thread per block; the
  outgoing and current graphs of a crossfade render one after the other), master lanes only by the audio thread.
- Evaluation position (content-aligned, so live and offline agree although their plugin handoff latency differs): every lane is
  evaluated at the timeline sample of the content it touches, using the PDC plan already computed in `setGraph`:
  - `pan` (applied before the inserts): `pos - arrival(t)`;
  - `volume` (fader, after the inserts): `pos - (arrival(t) + latency(t))` (= `TrackPlan::out`);
  - master `volume`: `pos - pdcTotal`;
  - `pluginMix`: `pos - arrival(t)` at the insert's INPUT; the per-sample mix values travel with the audio through the
    PluginInsert adapter and the handoff (stored beside the block, applied when that block's wet output is mixed), so the
    handoff latency is followed exactly; lockstep (offline) applies them to the same samples directly. Earlier inserts'
    own latency on the same chain is not added (documented limit; identical live and offline).
  `pos` = the playhead of the sample (`pos0 + i`). Track fields `autoPre`/`autoPost` (int32) are filled in setGraph.
- Units: `volume` target = `clamp(staticGain * 10^(v/20), 0, kMaxGain)` (= dbToLin(gainDb + v)); the dB->linear power is only
  recomputed when v changes (hold/flat runs are free). `pan` target = clamp(v, -1, 1). `pluginMix` = clamp(v, 0, 1) in float.
- The automated value REPLACES the glide target for that sample; the existing slew (gain/pan 1/256 per sample, plugin mix 1/32)
  still runs, so a ramp slower than the slew is followed exactly and a jump (hold step, locate) glides without a click.
- Not playing: static targets (unchanged `snapStates`), automation is not evaluated.
- Plugin mix: `PluginInsert::process(io, n, const float* mixCurve = nullptr)`; the adapter keeps a mix buffer beside `acc`/`out`
  (allocated in prepare); `HandoffClient::process(..., const float* mixCurve)` keeps the mix values of the block it sent and
  applies them when that block's wet output comes back. nullptr = the atomic `mix` (unchanged path). The engine fills the curve
  in the node's scratch (one more kMaxBlock float buffer per participant, allocated at construction).

## 5. Not in this step
- `pluginParam` apply (service -> mm-plugin-host per-block sample-offset parameter queue, VST3 IParameterChanges): cp4 or
  follow-up 3570b1. Lanes are validated, stored and reported as `ignored`.
- Send-level automation (no automation prop yet), master pan (the engine has no master pan), instrument-slot dry/wet.

## 6. Tests (done-when)
- TS: `test/automationWire.test.ts` (split/reassemble round trip, every part < 64 KiB, invalid/oversize refused) + the protocol
  request validation case.
- Native: offline render of a linear pluginMix ramp 0 -> 1 over 4096 samples on MirageStubGain over a DC input: every output sample
  equals `dry + (wet - dry) * fround(snapshotValueAt(...))` exactly; the existing realtime-vs-offline floatHash parity test still
  passes; `npm run test:rt` (allocation guard) passes.

## 7. Review (senior-engineer, sonnet, 2026-11-12): approve with changes
Accepted, and they OVERRIDE the text above where they differ:
- B1 identity: every Automation object gets an internal monotonic `serial` (like `Graph::gen`); the engine publishes
  `curAutoSerial`/`oldAutoSerial`; reclaim uses the serials. The snapshot `gen` is only used for the stale check.
- B2 growth: at most 2 published-but-unapplied Automation objects; a third `setAutomation` commit replies `automation busy`
  (main keeps the newest snapshot and retries on its next tick). While no device runs, `flushIdle()` applies queued commands on
  the control thread (as for graphs), so objects do not pile up when stopped.
- B3 atomicity: the Swap command itself carries the re-resolved Automation (`Command::automation` next to `Command::graph`), so
  a graph and its lanes always become current in the same apply. On a swap the engine moves `autoCur` to `autoOld` together
  with `cur -> old` (and clears it with `old`), so a crossfade's outgoing graph evaluates the lanes it was resolved against
  (also fixes slot aliasing: a reused slot never sees another track's lanes). A standalone `setAutomation` replaces only
  `autoCur`, and is queued at the `at` of the newest Swap when that graph is not applied yet (equal times keep queue order),
  else at the next block.
- Throttle: main sends at most 10 Hz (trailing edge) and skips a snapshot whose content hash equals the last sent one.
- Staging: caps enforced per part (lanes, points per lane, total points), a repeated/out-of-order part or another gen drops the
  staging; the staging is dropped on pipe disconnect and after 5 s without the next part.
- Cursors padded to one cache line per lane (no false sharing between parallel nodes).
- Documented limit (kept): pluginMix at insert N is early by the own latency of earlier inserts on the same chain; identical live
  and offline.

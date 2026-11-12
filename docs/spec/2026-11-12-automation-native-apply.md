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

## 8. Plugin parameter lanes (DAW-E7c2, task 3570b1)
Goal: `pluginParam` lanes (normalised 0..1, stable VST3 ParamID, insert positions 0..3 incl. the master chain) play in the hosted
plugin, live and offline, with the same values on the same content samples. The wire format (protocol 20) is unchanged.

### 8.1 Value rule: a 32-sample content grid
- JUCE's VST3 host passes parameter changes to the plugin only at sample offset 0 of a `processBlock` call
  (`juce_VST3PluginFormatImpl.h`: `inputParameterChanges->set (id, value, 0)`); there is no public sample-offset API. The host
  therefore splits a block into sub-blocks at the change points and sets the values before each sub-block (8.4).
- To keep live (handoff blocks of `blockFrames`) and offline (lockstep segments of any size) identical, the value is anchored to
  the CONTENT timeline, not to block boundaries: at content sample `s` (= `pos - autoPre`, the insert input, like `pluginMix`) the
  parameter is `q(s) = float(clamp(value(lane, s - floormod(s, 32)), 0, 1))` — the lane sampled at the start of its 32-sample grid
  cell and held for the cell. Every block boundary then only re-states a value that already held, so block sizes never change
  the result. Cost: a hold step lands up to 31 samples late (0.65 ms at 48 kHz) and a linear ramp becomes a 32-sample staircase
  (documented limit; identical live and offline). Plugins smooth their own parameters anyway.

### 8.2 Engine (audio thread)
- `Automation` gains, per node and insert position, up to `kMaxParamLanes = 16` entries `{lane, paramId}` (resolved on the control
  thread; lanes beyond 16 per insert are counted in `ignored`). Pure function of the sample as before (cursor = search hint).
- `runPlugins` fills insert k's change list just before calling it (one buffer per participant, `kMaxParamLanes * (kMaxBlock/32 +
  1)` entries of `ParamEvt { uint32 id; uint32 offset; float value; }`, allocated at construction and memory-locked like the mix
  curves): offset 0 for every lane, then at every grid start inside the segment where the value differs from the lane's previous
  entry. Entries are sorted by offset (offsets outer, lanes inner). Nodes without param lanes skip all of it (bit-exact as before).
- `PluginInsert::process (io, n, mixc, ev, count)` (live) accumulates the entries beside the audio with the offset moved into the
  adapter block. Per insert a 16-entry table `{id, last value, used this block}` dedupes: an entry equal to the value already
  queued for that id in this block is dropped (segment-start re-statements inside a grid cell). When a block is handed over, every
  id used in it is CARRIED: the next block starts with `{id, 0, last value}`, so each block is self-contained (a block the host
  skipped never leaves a stale value) and a lane that stops being automated stops being re-stated after one block (the user's own
  knob moves are not overridden). A 17th id in one block is dropped and counted (`paramDropped`).
- `PluginInsert` lockstep (offline) passes each run's entries (offset rebased to the run) straight to `processLockstep`; a run that
  starts mid-segment gets the carried values at offset 0 the same way.

### 8.3 Region layout (shared memory, `kVersion` 3 -> 4)
- ToHost slot: `SlotStamp { stamp, frames, midiCount, paramCount }` | MIDI `[maxMidi]` | params `ParamEvt [maxParams]` | audio.
  `maxParams = kMaxParamLanes * (blockFrames / 32 + 1)` is DERIVED in `RegionLayout::compute()` from the negotiated block size (no
  new command-line argument, nothing host-written); the header's former `reserved` word carries it and `matches()` compares it
  together with the version, so an old host (version 3) refuses the region (`kBadRegion`) and a new host refuses an old region.
  Sizes: 16 x 17 x 12 B = 3.2 KiB per slot at 512 frames, 24 KiB at 4096.
- The service writes the entries and `paramCount` before the stamp (release), like MIDI; the count is capped at `maxParams`
  (excess dropped and counted). FromHost is unchanged.

### 8.4 Host (mm-plugin-host, the unit's processing thread; untrusted input, not real-time critical for the service)
- `HandoffServer::pump` passes `(ev, paramCount)` to a 7-argument `proc` (5-argument procs unchanged). The host reads
  `paramCount` once and clamps it to `maxParams`; every entry is copied once and checked: `offset < frames`, offsets
  non-decreasing, value finite in 0..1, id known; anything else is skipped and counted (never trusted, never a crash).
- At load the host builds `paramId -> AudioProcessorParameter*` from `getParameters()` (`getParameterID()` is the decimal VST3
  ParamID for hosted VST3 parameters) and a last-set value per parameter (message thread, before the worker starts; no
  allocation per block).
- Per block: sub-block boundaries = the distinct offsets where some entry's value differs from its parameter's last-set value
  (offset 0 always starts the first sub-block). Before each sub-block `setValue()` for its entries, then `processBlock` on the
  sub-range (buffer pointers offset, MIDI events of the range rebased; the gap's all-notes-off goes into the first sub-block). A
  block without changes is one `processBlock`, as today.

### 8.5 Reply and tests
- `ignored` no longer counts `pluginParam` lanes on positions 0..3 of known tracks/master (only the > 16-per-insert excess,
  instrument slots, unknown ids).
- plugin_handoff_test: entries arrive with the block they belong to (live: one block later, aligned with that block's audio;
  lockstep: the same call), carry and dedupe, the 17th id dropped and counted, region version/maxParams mismatch refused,
  hostile entries (offset out of range, NaN, unsorted, huge count) skipped; rt_test: param lanes resolved, 0 allocations.
- Native: `MirageStubParam` (test-only VST3, one `gain` parameter 0..1, applied as a per-block constant): an offline render of a
  0 -> 1 ramp over 4096 samples on DC equals `dry * q(s)` on every sample exactly; live (real-time render path) equals offline
  after the handoff latency.

### 8.6 Review (senior-engineer, sonnet, 2026-11-12): approve with changes
Accepted (they override 8.1-8.5 where they differ):
- Crossfade (raised as "confirm"): only the CURRENT graph runs inserts (the outgoing graph of a crossfade is mixed dry,
  `mixGraph (old, ..., false)`), so an insert only ever receives the param entries of the current graph's Automation. Kept as a
  rule: param lanes are evaluated only on the insert path.
- The host derives `maxParams` from its own `compute()` (command-line block size), never from header memory; the header value
  only takes part in `matches()`. The host copies `paramCount` and the entries ONCE, then validates (a slow host can see the slot
  reused). `static_assert (sizeof (ParamEvt) == 12)`; the params block is 64-byte aligned.
- `pump` picks the 7-argument call with `if constexpr (std::is_invocable_v<Proc, float* const*, int, int, const MidiEvt*, int,
  const ParamEvt*, int>)` (exact argument types).
- A carried offset-0 entry followed by a new value at offset 0 for the same id REPLACES the carried entry in place (never two
  entries for one id at one offset): the worst case is then exactly `blockFrames/32 + 1` entries per id = `maxParams`; a test
  fills the cap exactly.
- Host scratch path (plugin wants more channels than the bus): the scratch pointers are offset per sub-block and the copy-back
  covers the sub-range.
- Grid constant `kParamGrid = 32` in one place (64 is the fallback if hosting cost shows up in measurements; follow-up).
- Documented limits: (a) live equals offline only for plugins whose output does not depend on block size (FFT/look-ahead/
  oversampling plugins differ because live splits at handoff blocks and offline at segment boundaries; the values themselves are
  identical); (b) `setValue` goes to the processor and the edit controller queue but the plugin's editor may not follow the
  automated value; (c) a lane that ends leaves the plugin at its last automated value (which then is what the plugin's state
  saves), as in other DAWs; restoring a baseline is a later choice.
- Overflow drops (17th id per insert, entries above the cap) stay counted and visible (`paramDropped`), and resolve-time excess
  lanes stay in `ignored`.
- As built (cp2): a carried id keeps its place in the 16-entry table for the one block it is carried in, so when a snapshot swaps
  one of 16 automated parameters for another, the new one starts one handoff block later (counted once in `paramDropped`).
  Test stubs: `MirageStubParam` uses a continuous range (JUCE's short `AudioParameterFloat` constructor snaps to 0.01 steps).

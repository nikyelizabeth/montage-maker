# Adaptive Audio Scheduling (AE-2): design and prototype findings

Status: prototype only, disabled. Source: `native/audio-service/src/AdaptiveSched.h` (not included by the engine),
test and bench `native/audio-service/test/adaptive_sched_test.cpp` (built only with `-DMM_ADAPTIVE_SCHED=ON`).
Run: `npm run test:adaptive` (parity/switch tests) and `npm run test:adaptive -- --bench <tracks> <seconds>`.
Feature name is our own ("Adaptive Audio Scheduling"); no third-party trademarks in UI or docs.

## 1. Idea
Two paths feed one mix.
- **Real-time path (RT)**: the current `mmrt::Engine` callback. Small blocks (device buffer), runs on the audio thread.
- **Pre-processed path (PRE)**: a playback-only track (clips + insert chain) is rendered ahead of the playhead in large blocks
  (default 2048 frames) on a worker thread into a lock-free stereo ring ("lane"). The audio thread only copies from the ring
  and sums it with the RT tracks. Cost on the audio thread per lane drops from "whole chain" to "memcpy + add".

## 2. Path classification rules
A track is **RT** if any of these holds, otherwise **PRE** (default for plain playback tracks):
1. Armed for recording or input-monitored (live input).
2. Any clip source or insert that consumes live input: live instrument, MIDI input routed to it, sidechain key coming from an RT track.
3. A plugin editor is open or was edited in the last N seconds (parameter changes must be heard within one device block).
4. A plugin that declares or reports non-deterministic/time-dependent processing, or is flagged `rtOnly` by the AE-1 host (unknown = RT).
5. A parameter is being moved live (control surface, UI drag, MIDI learn). Automation lanes are fine: they are a function of position.
6. User override per track: Auto (default) / Always real-time / Always pre-process (the last is refused for 1-4, with a reason).
7. Anything downstream of an RT-only node on the same chain is RT as well (a bus fed by an armed track; sends from an RT track into a PRE track's insert key).
A PRE track whose destination bus is itself PRE stays PRE; the bus insert chain is classified by the same rules.

## 3. Switch triggers
Promote (PRE -> RT) when: arm/monitor on, editor opens or a live parameter moves, MIDI/live source routed in, or the lane misses a pull (underrun).
Demote (RT -> PRE) only after a hysteresis of 5 s of quiet (none of the triggers above), so a user tweaking a plugin never flaps.
### How a switch is done (measured in `switchTest`)
The lane's chain state lives on the worker and is *ahead* of the playhead, so the audio thread cannot just take it over.
1. Control/worker thread builds a **fresh** chain instance for the track and **pre-rolls** it from `pos - W` to `pos`, output discarded.
2. At a block boundary the audio thread swaps the track to the new instance (one atomic pointer exchange, no lock) and stops pulling the lane.
3. The worker for that lane is stopped by the control thread afterwards.
4. To hide any residual state difference, the first RT blocks cross-fade (64..256 frames) from the ring samples (still available: the ring leads by >= one block).
Measured (this PC, 4-insert chain EQ/comp/sat/limiter, not QUIET):
| pre-roll | prepare time | max abs diff vs uninterrupted | frames until diff < 1e-6 |
|---|---|---|---|
| 1024 frames (21 ms) | 0.25 ms | 0.083 | 16380 |
| 4096 frames (85 ms) | 1.1 ms | 0.0072 | 13533 |
| 16384 frames (341 ms) | 3.3 ms | 2.4e-6 | 1302 |
Decision: use a 16384-frame pre-roll (>= 341 ms at 48 kHz, and at least the chain's reported latency + 4x the longest envelope time constant),
then cross-fade 128 frames. The switch is **not** sample-identical on its first blocks (a compressor envelope needs history); that is
acceptable for arm/edit (live material replaces it) and is hidden by the cross-fade for playback switches. Switch latency from arm to
audible RT output is the prepare time (3.3 ms) plus at most one device block. Future improvement: periodic chain state checkpoints on the
worker (cost of copying `Fx` state still to be measured) would make switches exact.
Seek/loop jump: stop the lane worker and `start(newPos)`; until the ring primes (about 2 blocks, <1 ms per lane here) the track
renders RT from a pre-rolled fresh chain (same as a switch). Transport stop: lanes stop; pre-render stops with it.

## 4. Sync and mixing of both paths
- One absolute frame counter (the engine's block start position) indexes both paths. A lane pull is rejected unless `pos == consumed`,
  so a lane can never drift by a sample.
- Mix order is the graph's fixed order. Summing PRE and RT contributions in that order made the output **bit-identical** to RT-only in
  the prototype (parity test: 8 tracks, 6 lanes, 2 s, `memcmp` equal; pre blocks 256/1024/4096 equal).
- Block-size invariance is a hard requirement on every insert on a PRE track (built-in effects satisfy it: Eq, Compressor, Saturation,
  Limiter verified; the rest must be added to the parity fixture before they may be PRE). State carries across calls, parameters are a function of position.
- The audio thread never waits: `pull` is wait-free (two atomic loads, a copy, one atomic store). A miss returns false immediately (0.1 us measured).

## 5. PDC interplay (DAW-E6)
- PDC delays are planned on the graph as today; a lane's samples are the *output of the full chain* including its reported latency, so the
  PDC delay ring sits after the lane read (same place as after the RT chain). No change to `Pdc.h` planning.
- A re-plan on latency change (plugin reports a new latency) invalidates the lane: restart it at the current position (stop + start).
- Because lanes are keyed by position, PDC never has to know which path produced a track.
- Pre-render lead time adds latency only to *starting* playback (ring priming), never to steady-state or to RT tracks.

## 6. AE-1 plugin host modes
- Out-of-process hosted plugins process in the worker for PRE tracks: one IPC round trip per 2048-frame block instead of per 64..256-frame
  block, so the cross-process handoff cost drops by the block ratio (the synergy named in the addendum). Deadline for the worker call is
  `lead / 2`, not the device period; a timeout demotes the track to RT where the existing AE-1 timeout/bypass policy applies.
- Plugins must not be shared between a lane and the RT path at the same time (one owner at a time): a switch uses a fresh instance with
  state copied through the plugin's own state API, never the lane's live object.
- Instruments/MIDI-driven plugins are RT only (rule 2) until MIDI is pre-scheduled by position; this is a separate follow-up.

## 7. Failure modes and handling
| failure | handling |
|---|---|
| Worker stalled/late (CPU contention) | pull misses; the track is promoted to RT via the switch path (fresh chain + pre-roll). If the pre-roll itself cannot finish in time the miss is a dropout for that track only (silence), counted and shown. Never a wait on the audio thread. |
| Ring overrun by consumer (seek) | stop + start at the new position |
| Live edit while ring holds old audio | the edit classifies the track RT (rule 3/5); stale ring audio is discarded; cross-fade |
| Chain not block-size invariant | not allowed as PRE (parity fixture gate); falls back to RT permanently, with a diagnostic |
| Two threads running one stateful chain | forbidden by construction: a lane owns its chain exclusively; the prototype test originally hit this in an unpaced consumer and corrupted output (max diff 0.9), now guarded |
| Thread-per-lane explosion | production uses a fixed pool (cores - 2) with deadline-ordered lanes, not one thread per lane (the prototype uses a thread per lane for simplicity) |
| Worker priority inversion | workers run below audio priority, no locks shared with the audio thread (only atomics) |
| Soak regression | feature stays behind a flag; ships only if the soak shows no new dropouts and sample-accurate parity |

## 8. Benchmark (prototype, 64-frame callbacks at 48 kHz = 1333 us budget, paced, not QUIET)
Chain per track: EQ, compressor, saturation, limiter. Numbers are per-callback time on the audio thread.
| tracks | variant | p50 | p99 | max | p99 headroom | deadline misses |
|---|---|---|---|---|---|---|
| 24 | RT only | 442 us | 1306 us | 13152 us | 2% | 24 |
| 24 | 3 of 4 PRE | 134 us | 614 us | 1792 us | 54% | 2 |
| 24 | all but one PRE | 46 us | 259 us | 756 us | 81% | 0 |
| 48 | RT only | 804 us | 1664 us | 3057 us | -25% | 159 |
| 48 | 3 of 4 PRE | 237 us | 1122 us | 2695 us | 16% | 21 |
| 48 | all but one PRE | 62 us | 324 us | 2071 us | 76% | 1 |
| 96 | RT only | 1634 us | 3007 us | 5381 us | -126% | 2237 |
| 96 | 3 of 4 PRE | 477 us | 2296 us | 4637 us | -72% | 49 |
| 96 | all but one PRE | 86 us | 470 us | 4382 us | 65% | 6 |
Caveats: other agents were running on this PC (contaminated per the QUIET rule), so max/tail values are indicative; thread-per-lane
(72 threads at 96 tracks) is a worst case for the scheduler, a pool would improve the tails. The total CPU is not reduced: the work moves
to other cores, so the gain is real only on multicore machines and when the worker cores are free.

## 9. Open items for implementation
1. Fixed worker pool + per-lane deadline scheduler; lead-time autotuning (target lead 2-4 blocks, ring 8 blocks).
2. Parity fixture covering every built-in effect and plugin type allowed as PRE; real-plugin parity is opt-in (`MM_REAL_PLUGIN_TESTS=1`).
3. Engine integration in `RtEngine.h` Track/Graph (lane per eligible track) + control protocol bits + UI (per-track Auto/RT/PRE, indicator, dropout counter).
4. Offline render ignores lanes entirely (it is already block-size independent), so export parity is unaffected; add a test that offline == live adaptive.
5. State checkpoints for exact switches; MIDI pre-scheduling for instruments.
6. Soak on the Solo 3rd gen under QUIET before any default change.

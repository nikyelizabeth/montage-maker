# Multicore audio graph (DAW-MC1, EP-1 + ME-2)

Status: design + prototype + benchmark (DAW-MC1). Production integration is task 3516; nothing in this document is enabled in the
shipping engine. Prototype: `native/audio-service/src/ParallelGraph.h`, test/bench `native/audio-service/test/mc_bench.cpp`
(`mm-mc-bench`). Results and go/no-go: `planning/reports/DAW-MC1.md`.

Scope: the native mixer graph that `mmrt::Engine::mixGraph` renders today (tracks with sources, trim, pan, polarity, insert chain,
fader, pre/post sends, outputs to master or a later track, folder gains, master chain). Real-time rules of
`native/audio-service/README.md` apply unchanged to everything below; where this design needs an exception it says so explicitly.

## 1. Graph model and dependency scheduling

- Nodes: one node per graph track (source track, instrument track, group bus, aux return, folder) plus the master node. A node's
  work = render sources -> trim -> pan/polarity -> insert chain -> pre sends -> fader -> post sends -> output contribution.
- Edges: `outTo` and every `SendTap.to`. The control side (`Controller`) already guarantees edges only point to a LATER track index
  (cycles never reach the audio thread), so the graph is a DAG in index order.
- Schedule = **topological levels**, computed on the control thread when the graph is built (never on the audio thread):
  `level(node) = 0` without inputs, else `1 + max(level(input))`; master is the last level. Stored with the immutable `Graph`
  as flat arrays (`levelStart[]`, `levelNodes[]`, per-node `inputs[]` in ascending sender index). Bounded by `kMaxTracks`.
- Why levels and not work stealing: our graphs are wide and shallow (64 tracks -> a few buses -> master: 2-4 levels). Levels give
  one barrier per level, no per-node dependency counters to reset each block, no lock-free MPMC deque, and a trivially bounded
  loop. Work stealing / dependency counting only wins on deep, unbalanced graphs; revisit if EP-4 measurements show idle workers at
  barriers dominating (the prototype exposes per-level join wait time).
- Within a level, nodes are claimed dynamically (atomic counter), heaviest-first order precomputed on the control side from the
  previous graph's measured node cost (default: index order). Claim order never affects output (section 3).

## 2. Real-time-safe worker pool

- `N - 1` worker threads + the audio callback thread itself (it always participates, so 0 workers == today's single-thread engine).
- Created, prioritised and destroyed on the control thread only (service start, device restart, worker-count change). Never on the
  audio thread. All per-worker scratch (mono/stereo scratch, send accumulators) is allocated at pool creation, sized `kMaxBlock`.
- Priority: every worker registers with MMCSS "Pro Audio" at `AVRT_PRIORITY_HIGH` (same path as `RtThread.h`), fallback
  `THREAD_PRIORITY_TIME_CRITICAL`; affinity is NOT pinned (Windows schedules better than a fixed mask on hybrid P/E-core CPUs);
  flush-to-zero/denormals-are-zero set per block (`mmdsp::ScopedNoDenormals`). POSIX: `SCHED_FIFO` when permitted, else normal.
- Wake-up: one counting semaphore (`CreateSemaphore`, POSIX `sem_t`). The audio thread posts it (non-blocking kernel call, never
  waits) once per block for each worker; a worker that wakes late finds the block generation already finished and sleeps again.
- Claims: per level a 64-bit atomic `(generation << 32) | nextIndex`; a claim is a CAS that fails if the generation moved on, so a
  late worker can never touch the next block. A per-level `done` counter is incremented after a node's output is written
  (release ordering); the next level starts when `done == size` (acquire).
- **Exception to rule 1 (no waiting), stated explicitly:** at a level barrier the audio thread spins (`_mm_pause`) until nodes
  already *claimed by workers* finish. It never waits for an unclaimed node: it claims and renders those itself. The spin is
  therefore bounded by the longest single node of the level, provided the worker holding it keeps running. Risks and mitigations:
  (a) a worker preempted mid-node -> MMCSS priority equal to the device thread; (b) a plugin node that is slow -> plugin nodes are
  never rendered inside the worker but handed to the plugin host (section 4), so a worker never runs untrusted code;
  (c) the spin time is measured (`joinWaitNs`, worst per block) and published like `Engine::stalls` so EP-4 can blame it.
- No locks, no allocation, no I/O on workers either: workers run exactly the same audio-thread code as the callback.
- Memory: nodes write only (a) their own state (insert chain, smoothing state; one node is rendered by one thread per block) and
  (b) their own output buffer. Nothing is shared between two nodes of the same level. Buses read their inputs' buffers after the
  barrier. Meter rings stay SPSC: each track's meter record is written by whichever thread rendered that node, and the ring's
  release store publishes it (single producer per block, ordered across blocks by the barrier + semaphore happens-before).

## 3. Determinism (live == offline == any worker count)

- Push summing (`busL[to] += ...` from several senders) is order-dependent in floating point and cannot be parallel. The design
  uses **pull summing**: each node writes its post-fader contribution and each send contribution into per-node buffers; a bus (and
  master) sums its inputs **in ascending sender index** at the start of its own render. The sequence of double additions is then
  fixed by the graph, not by thread timing, so output is bit-identical for every worker count and every claim order (prototype
  test: `mm-mc-bench test`).
- Parity with the current serial engine: today's plain path adds a track's contribution to master as several separate additions
  (`L += v*pl; L += al` for mono+stereo sources). Pull summing reproduces it exactly only if each node keeps the same addition
  sequence. Rule for 3516: the multicore path keeps the serial path's per-node arithmetic and stores each contribution as the exact
  terms the serial path would have added (at most two per sample per channel), and the 1-worker run of the new scheduler becomes the
  reference. The prototype proves: serial push reference == parallel pull, bit for bit, on the fixtures (because the pull keeps the
  same per-input order and precision). 3516 must re-run `rt_test`'s existing bit-exact fixtures with the scheduler on; any case that
  cannot stay bit-exact is documented with a tolerance (max |diff| <= 1e-6 relative, see report) and never silently accepted.
- Offline render (`OfflineRender.h`) uses the same scheduler with the same worker count rule; because output does not depend on the
  worker count, offline may use all cores while live uses the configured count.

## 4. Plugin-host processes (DAW-E1, AE-1) and PDC

- A hosted plugin chain is a node whose processing happens in a plugin-host process via the shared-memory SPSC handoff of
  `docs/spec/2026-11-05-plugin-host-design.md` §3. In the graph it is split into two scheduled stages: `post` (write the input block,
  signal the host event) and `collect` (read the block due this callback; late = dry/bypass, counted `hostLate`). With the one-block
  handoff latency this means the host works in parallel with our workers naturally; the graph needs no thread for it.
- AE-1 modes (Shared / Grouped / Individual) only change how many host processes serve the nodes; the scheduler sees the same
  post/collect nodes. Individual mode gives real multicore for plugins (one process per instance); Shared mode serialises plugins in
  one host process (a future host-side pool may parallelise it; out of scope here).
- PDC (DAW-E6): latency per node = inserts' latency + host handoff latency. The control side computes each node's path latency to
  master and inserts compensating delay lines on the shorter inputs of each summing node (bus and master), so delay buffers are
  per input edge and pre-allocated with the graph. PDC is part of the node's arithmetic, therefore deterministic and identical
  live/offline. AE-2 pre-processing later runs eligible subgraphs ahead in larger blocks on the same pool.

## 5. Fallback and failure behaviour

- Single-thread fallback = worker count 0: the audio thread runs every level itself (same code, same output). Automatic fallback to
  0 workers when: worker creation fails, MMCSS registration fails for any worker and the fallback priority is also refused, the
  machine has fewer than 4 logical cores (auto mode), or the graph has fewer nodes than 2x participants (overhead > gain; auto mode).
- Per block: if a level has a single node, it is rendered inline without posting the semaphore.
- Device restart / sample-rate change: the pool is stopped and recreated on the control thread while the device is stopped.
- Bad output guard (MX-0 cp5) remains per node; it already runs inside the node's own work.

## 6. Worker-count setting

- Setting `audio.engine.workers`: `auto` (default) | `0` (single thread) | `1..(logical cores - 1)`. Auto = `min(physical cores - 1,
  max(0, nodes/4))`, capped at 8, 0 below 4 logical cores; on hybrid CPUs prefer the P-core count (EcoQoS is never set on workers).
- Changed on the control thread; the new pool is built, then published with the next graph swap (old pool torn down after the swap
  is acknowledged, like `Controller::reclaim`).
- Exposed in Settings > Audio > Performance (EP-4 panel) as "Processing threads"; diagnostics show per-worker load and the worst
  barrier wait.

## 7. One mixer control layer (ME-2)

- All mix changes (faders, pans, mutes/solos, sends, insert params, control surfaces, OSC, AI actions, automation) are expressed as
  the same validated operations in the shared command registry (`src/shared/commands.ts`) -> one undoable mixer operation type
  (`mixer.setParam {target, param, value, ramp?}` and structural `mixer.route/insert`) applied to the project model as a transaction.
- The engine receives only the resulting state: continuous parameters via the existing atomic `ParamSlot` / `InsertParams` targets
  (lock-free, last-writer-wins, smoothed on the audio thread), structural changes via a new immutable graph (SPSC command + graph
  swap). Nothing in the engine knows which surface caused a change.
- Automation lanes are evaluated from the timeline sample on the node that owns the parameter (a pure function of the output sample,
  rule 7), so live and offline produce the same values regardless of block size and worker count. Surfaces/OSC/AI feed values at
  control rate through the same operation path; when automation is in Read, the lane wins; Touch/Latch write through the same op.
- Determinism: offline render consumes the automation lanes, never the live surface stream, so parity holds.

## 8a. Integration design (DAW-MC2, 2026-11-11)

Bounded change inside `native/audio-service/src/RtEngine.h` plus one new header; no new process, no IPC surface beyond one
setting field.

1. **One node function for both paths.** `mixGraph`'s per-track body moves into `renderTrack (g, ti, st, tg, n, pos0, useInserts,
   Scratch&, NodeOut&)`. It writes the track's results instead of pushing them:
   `pre[2]` (float, post-insert pre-fader; routed only), `post[2]` (float: routed post-fader output, or the plain path's
   `v * pl` term), `dterm[2]` (double: the insert path's `tl * gain`, or the plain path's stereo `al` term) and `masterKind`
   (0 none, 1 post, 2 dterm, 3 post then dterm). Meter, trim, pan/fader slew, fault guard, sources: unchanged code.
2. **Serial path (0 workers) = push.** For each track in index order: `renderTrack` into the single serial `NodeOut`, then push
   exactly as today: pre sends (in order), post sends, `outTo` into `busIn`, or the master terms into L/R. Per sample and per
   accumulator the sequence of additions is unchanged, so every existing bit-exact fixture is the regression test.
3. **Parallel path (N workers) = pull.** Control side (`Controller::setGraph`, never the audio thread) adds to the immutable
   `Graph`: per track `inputs` (sender ascending; per sender pre sends, post sends, main output - the push order) and
   `mcOrder/mcLevelStart` (topological levels; master is not a node: the audio thread sums master terms in ascending track
   index after the last level). Each track renders into its own `NodeOut` (pool-owned, `kMaxTracks` x 32 B/frame x kMaxBlock =
   8.4 MB, allocated and memory-locked only when workers > 0). A bus first sums its inputs into its `busIn` slot in the stored
   order, then renders. Pre-send gain `level * audible(sender)` is recomputed from the same `Targets`. Result: bit-identical to
   the serial path for any worker count and claim order.
4. **Pool** (`GraphWorkers.h`, Windows events / POSIX semaphores, keeps `RtEngine.h` free of `<windows.h>`): N threads,
   MMCSS Pro Audio via `RtThread.h`, one auto-reset event each; created/destroyed only on the control thread while the engine is
   not driven (`Engine::setWorkers` refuses while driven; the service applies a changed count on the next device (re)open).
   The engine sees only `WorkerHost { wake(); count(); }` plus `Engine::participate (worker)`. Claims/done counters and the
   generation guard are the DAW-MC1 prototype's (64-bit `gen<<32|index` CAS; late workers return). Per-participant scratch
   (mono/SL/SR/TL/TR) is pool-owned; participant 0 is the audio thread.
5. **Barrier (the one RT exception, section 2):** the audio thread spins only for nodes already claimed by a worker; it claims
   and renders every unclaimed node itself, so a worker that never wakes costs nothing but parallelism. Published:
   `mcBlocks`, `mcJoinNs`, `mcWorstJoinNs` (worst per block, reset with `resetStalls`), nodes by audio thread / workers.
6. **Selection per block:** parallel only when workers > 0, the graph has >= 2 nodes per participant and some level holds >= 2
   nodes; otherwise the serial push path (no wake posted). Crossfade blocks run the outgoing graph and the current graph one
   after the other, each through the same selection.
7. **Default dark.** `workers` setting: `auto` | 0..N. Until the QUIET-PC benchmark and soak show no p99 regression the
   service treats `auto` as 0 (DAW-MC1 condition); explicit numbers take effect. Offline render: same engine, same rule.
   **Enabled 2026-11-11 (DAW-MC2b):** the QUIET-PC numbers (planning/reports/DAW-MC2b.md) showed no regression at 64 or 128
   frames, so `AUTO_MULTICORE_ENABLED = true` (main resolves `auto` with the DAW-MC1 rule). The service's offline render keeps
   its single-thread engine (identical output).
8. **Failure:** pool creation failure or any worker thread refused -> 0 workers (serial path), reported in the device status
   (`workersActive`).
9. **Instrument sources in nodes (DAW-MC2b):** `prepareMonoSources` only collects the block's unique sources (cur + old graph)
   and the context. A source used by exactly one track renders inside that track's node (`renderTrack` ->
   `renderSegmentSource`, on whichever thread claims the node; only that node touches the entry). A source used by both graphs
   of a crossfade, and every source of a block that mixes nothing (stopped, no graph), renders serially before the mix, once.
   `finishMonoSources` after the join renders any deferred entry no node reached. Owner/rate/finite checks and
   `sourceFailures` are unchanged; a graph never holds the same source twice (Controller refuses it). rt_test: 12 stateful
   instruments, swap keeping 11 and replacing 1, bit-identical at 0/1/3/7 workers, no allocation.

## 8. Acceptance for 3516 (implementation)

1. `rt_test` bit-exact fixtures pass with the scheduler at 0, 1, N workers; new fixture: 64 tracks + 4 buses + sends.
2. Allocation guard extended to workers (count `operator new` on worker threads during render): zero.
3. Soak (QUIET machine) at 64/128 frames: no new xruns versus single-thread on a light project; heavy fixture headroom gain >= the
   DAW-MC1 benchmark minus 20 %.
4. Worker-count setting + auto rule + fallback tested; EP-4 shows per-worker load and barrier wait.

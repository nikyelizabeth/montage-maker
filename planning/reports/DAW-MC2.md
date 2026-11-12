# DAW-MC2 — multicore mixer graph (EP-1), engine + service + setting (dark)

Agent: claude-opus
Result: partial (engine, pool, service request, main setting and tests done and committed; Settings UI + help page, QUIET-PC soak/bench, enabling auto and the instrument-source follow-up moved to planning/queue/3516b-DAW-MC2b-processing-threads-ui-quiet-soak.md)

Journey status: Music Studio playback/export unchanged (single thread by default; every existing bit-exact fixture passes at 0, 1 and 3 workers). No journey stage regressed; no new user-visible control yet.

## What and why
- Design: docs/spec/2026-11-11-multicore-audio-graph.md §8a (integration). Reviewed by senior-engineer (Sonnet) before coding: **go with changes**. Accepted: (1) a late worker must never dereference a freed graph → the claim word carries `gen|start|size|index`, the graph/run context is read only after a won CAS (run still live); (2) 32-bit generation compare everywhere (wrap-safe, gen 0 skipped). Also accepted: pool joined before engine members die (`~Engine`), FTZ per worker run, buffers passed to the memory-lock hook, clicks once per graph run. **Rejected** (recorded risk): a spin timeout at the level barrier — a node still running on a worker after a timeout would race the next block's render of the same node; the spin stays bounded by the longest claimed node (MMCSS on workers), measured as `worstJoinUs`.
- Engine (native/audio-service/src/RtEngine.h): mixGraph's per-track body is now `renderTrack` writing a `NodeOut` (pre/post float, double term, master-term kind). Serial path (`pushTrack`) adds the identical terms in the identical order (today's engine, bit-exact). Parallel path (`mixParallel`/`mcParticipate`/`mcNode`) renders level by level, buses pull their inputs in the stored push order (`Track::inputs`, `buildSchedule` in `Controller::setGraph`), master sums in ascending track index → bit-identical for any worker count and claim order. `Engine::setWorkerHost` (control thread, refused while driven), `mcWork`, `mcStats`; `poolFactory` test hook.
- Pool: native/audio-service/src/GraphWorkers.h (auto-reset event per worker, MMCSS Pro Audio, `wake()` only posts).
- Service (Main.cpp): protocol 12 `setEngineWorkers {workers: 0..15}`, applied immediately when nothing drives the engine, else right before the next device / null-clock start; `engineStats` adds `workers`, `parallelRuns`, `worstJoinUs`.
- Main: `src/shared/engineWorkers.ts` (setting `auto | 0..15`, DAW-MC1 auto rule, `AUTO_MULTICORE_ENABLED = false` = dark until QUIET bench), profile app file `audioengine`, IPC `audio:engineWorkers:get/set` (not yet in preload/UI), DeviceController sends the resolved count right before every `openDevice` (older service: refusal ignored → single thread).
- Soak: `npm run soak:tracks -- <s> <tracks> <frames> workers=N` (rt_test tracksbuf with the pool; prints `TRACKSMC`).

Touched modules: native audio service (RtEngine.h, GraphWorkers.h new, Main.cpp, rt_test.cpp), shared protocol (audioProtocol.ts v12), main audio IPC/devices/storage, docs (spec §8a, DAW-AUDIO-SERVICE.md, MAP).

## Commits
- 35f4cd33 cp1a engine scheduler + pool + rt_test
- (this commit) cp1b service request, main setting, soak option, docs, report

## Tests (real output)
- `npm run test:rt` (rt_test): ALL PASSED. Multicore parity: 64-track fixture (58 sources, 4 buses, 2 aux, pre/post sends, polarity, folder gains, inserts incl. reverb + master compressor, timed swap crossfade, fader + mute changes, odd blocks) bit-identical at 1/2/3/7 workers, zero allocations on audio thread and workers; offline render with 3 workers == single-thread real time; random/late chaos workers bit-identical; pool change refused while driven. Whole suite repeated at 0, 1, 3 workers (comp hash 62d4eac72568dcbe at all three).
  `1 workers: runs 92, nodes audio 3084 / workers 2804, worst join 149.6 us` … `7 workers: runs 92, nodes audio 827 / workers 5061, worst join 219.0 us`
- `npm run test:native`: tests 89, pass 87, fail 0, skipped 2 (ASIO real driver, real plugins: gated). New: `engine: setEngineWorkers 0 / 1 / 3 renders the same bits; bad counts refused; stats report the workers`.
- `npm test`: tests 3940, pass 3937, fail 0, skipped 3. `npm run typecheck`: clean.
- Smoke soak (CONTAMINATED: not QUIET, other lanes may run — not a pass/fail of the engine): 64 tracks @128 frames, 10 s:
  - 0 workers: `misses steady 0, dynamic 0, seek 0; callback overruns 0; cpu avg 26.72%, cpu peak 48.51%`
  - 3 workers: `misses steady 0, dynamic 0, seek 0; callback overruns 0; cpu avg 10.98%, cpu peak 43.21%`; `TRACKSMC workers 3, parallel runs 3752, nodes audio 67433 / workers 166755, mean join 3.3 us, worst join 47.0 us`

## Findings / deferred risks
- Peak gain is small because instrument sources (`prepareMonoSources`) still render serially before the graph (32 of the 64 soak tracks). Follow-up: render a track's instrument inside its node (sources are per-track and owner-checked).
- Barrier spin has no timeout (see rejected recommendation). Bounded by the longest claimed node; MMCSS on workers; measured.
- Service offline render (`renderOffline`) keeps its own single-thread engine (output is identical anyway); the rt_test proves an offline engine with a pool is bit-identical.
- Node buffers: 8.4 MB, allocated and locked only while a pool is installed (soak: locked 38.2 MB vs 30.1 MB).
- One soak run with workers showed `refused edits 1` (`setInsert t61: unknown track`): the soak's control thread edited a track that its own graph swap had just removed; timing-dependent, not engine output.

## Not done (moved to 3516b)
Settings UI "Processing threads" (Audio device setup / EP-4 panel) + preload, help page + shots, QUIET `bench:mc -- 10` + `soak:tracks` at 64/128 (0 vs auto) and flipping `AUTO_MULTICORE_ENABLED`, instrument sources inside nodes.

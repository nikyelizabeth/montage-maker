# DAW-MC2b — Processing threads UI, QUIET measurement, Auto on, instruments inside graph nodes

Agent: claude-opus
Result: done (review 3516b1-UIREVIEW-DAW-MC2b.md is queued and runs next)

Journey status: Music Studio playback is unchanged in sound (bit-identical at every thread count, proven in rt_test); with Auto now on, a machine with >= 4 logical cores mixes on several cores (this PC: 9 threads at 480 frames). Export/bounce/freeze unchanged (offline single thread). No journey stage regressed; a new Settings control and help page.

## What and why
1. **cp1 Instrument sources inside nodes** (native/audio-service/src/RtEngine.h). `prepareMonoSources` now only collects the block's unique sources of cur + old graph and the context. A source used by exactly one track is rendered by that track's node (`renderTrack` -> `renderSegmentSource`), so on whichever thread claims the node. Sources shared by the outgoing and current graph of a crossfade, and every source of a block that mixes nothing (stopped / no graph), render serially before the mix, once per block (the task's "keep those few serial" option). `finishMonoSources` after the join renders any deferred entry no node reached (safety net). Owner/rate/finite checks and `sourceFailures` unchanged. The Controller already refuses the same source twice in one graph, so within a graph a source has one user.
   Codex decision: serial for crossfade-shared sources (rather than "render in the current graph's node and let the outgoing graph read it") because the outgoing graph is mixed first in `renderSegment`; a read-before-write ordering would need cross-graph dependencies. Crossfades are 1 block-range long; cost is negligible.
2. **cp2 Settings > Audio "Processing threads"** (AudioDeviceSetup.tsx, shared `Select` + `InfoTip` + `Notice`): Auto (recommended) / 1 (single) / 2..(logical cores - 1). Labels count threads including the audio thread; the stored value is the worker count (`threads - 1`), so "4" = 3 workers. Pure helpers `engineWorkerChoices` / `engineWorkersFromChoice` (src/shared/engineWorkers.ts). A saved value above this machine's range stays listed (never silently replaced). Note "Applies the next time the audio device opens." shows after a change and goes once the device has opened again. IPC through the model layer (`store/audioDriverSettings.ts` `loadEngineWorkers`/`saveEngineWorkers`, preload `engineWorkersGet/Set`); `audio:engineWorkers:get` also returns `active` = the running service's workers (`getEngineState`, read only when the service is already ready, never starts it). Ctrl K: the settings catalog row `processing-threads` (Settings search) and the `music.deviceSetup` description now names processing threads, so Command Search "Processing threads" -> Audio device setup… (individual audio settings are not commands, same as buffer size).
3. **cp3 Help** docs/help/music/processing-threads.md (what it does, Auto rule + measured numbers, when to lower it, identical output, limits), linked from docs/help/README.md and devices.md; images from the real harness run. Feature inventory: hand-maintained "Surfaces outside the registry" line now lists Audio device setup with Processing threads (scripts/ui-audit/inventory.ts -> planning/reports/UI-FEATURE-INVENTORY.md regenerated).
4. **cp4 QUIET measurement + Auto on** (below). Numbers do not regress at 64 or 128 frames -> `AUTO_MULTICORE_ENABLED = true`, test updated.

Touched modules: native audio service engine (RtEngine.h, rt_test.cpp), shared (engineWorkers.ts, settingsSections.ts, commands.ts description), main audio IPC (audioIpc.ts), preload, renderer Music AudioDeviceSetup view + store/audioDriverSettings.ts, docs (spec §8a item 9 + item 7 note, help page, README, devices.md, MAP), tools (inventory.ts hand-maintained line), harness check.
Deviation from Owns: settingsSections.ts, commands.ts (Ctrl K registration as the task requires), scripts/ui-audit/inventory.ts (feature inventory row), docs/spec (design note). All one-line/bounded.

## Commits
- a4dcfdb9 cp1 instrument sources inside graph nodes
- 4e8e21db cp2 Processing threads setting
- (this commit) cp3 help + inventory, cp4 QUIET numbers + Auto on, model-layer IPC, report

## Tests (real output)
- `npm run test:rt`: ALL PASSED (after cp1). New: `multicore: instrument sources render inside their nodes; bit-identical at 0, 1, 3 and 7 workers incl. a crossfade` (12 stateful StandInVoices sources on the 64-track fixture; timed swap keeps 11 objects and replaces 1; no allocation on any thread; sourceFailures 0). Whole suite at 0/1/3 workers, comp hash 62d4eac72568dcbe.
- `npm run test:native` (final): tests 89, pass 87, fail 0, skipped 2 (ASIO real driver, real plugins: gated).
- `npm test` (final, TAP summary): tests 3942, pass 3939, fail 0, cancelled 0, skipped 3. A first run failed `repository UI layer allowlist is current` (AudioDeviceSetup.tsx view IPC 16 -> 18): fixed by moving the two calls into store/audioDriverSettings.ts (allowlist not grown).
- `npm run typecheck`: clean. `npm run build`: ok. `npm run docs:map`: regenerated.
- Targeted: engineWorkers + settingsSections + commands + commandSearch 45/45; uiReachability 8/8; architectureScaffolding 6/6.

## In-app check
`node planning/app/checks/mc2b-processing-threads.mjs 1366x768` (built app, isolated data, Music Studio, WASAPI system device): **20/20 PASS** (final run with Auto on):
- Command Search "Processing threads" lists and opens Audio device setup…
- shared Select labelled Processing threads, default Auto; options Auto, 1 (single), 2..16 (20 logical cores)
- before the change the engine runs the Auto count (`active 8` at 480 frames); choosing "4" saves 3, shows the note, the running engine still has 8
- device re-opened -> `getEngineState.workers === 3`; note gone
- control visible with readable colours in mirage, studio, hardware, light, gray, pink, hc
Shots: planning/app/shots/mc2b-threads-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png (mirage, light, hc read: field and InfoTip aligned with Preview conversion quality, no clipping). Note: this device offers only 480 frames, so the check re-opens it by selecting an unlisted size (refused: "Closed: unsupported buffer size") and then 480 again.

## cp4 QUIET-PC measurement (planning/QUIET created; LANE-B-IDLE and LANE-C-IDLE present before the first run; FINISHED written after)
PC: 20 logical cores (main counts 10 physical). Auto = 4 workers at 64 frames, 8 at 128.

`npm run bench:mc -- 10` (MMCSS Pro Audio, 10 s per row), selected rows (block, workers: avg / p99 / max us, xruns):
| block | workers | avg us | p99 us | max us | load p99 % | xruns |
|---|---|---|---|---|---|---|
| 64 | 0 | 557.5 | 801.7 | 1289.6 | 60.1 | 0 |
| 64 | 4 (auto) | 192.5 | 265.4 | 851.3 | 19.9 | 0 |
| 128 | 0 | 1095.1 | 1339.9 | 1582.1 | 50.2 | 0 |
| 128 | 4 | 325.7 | 474.5 | 775.5 | 17.8 | 0 |
| 128 | 8 (~auto; 7 and 9 measured) | 278.3 / 277.4 | 381.0 / 440.3 | 1118.8 / 809.6 | 14.3 / 16.5 | 0 |
| 512 | 0 | 4313.7 | 4882.0 | 5492.0 | 45.8 | 0 |
| 512 | 7 | 770.6 | 1019.3 | 1232.3 | 9.6 | 0 |
(Full table in the run output: every worker count 1..15 improves avg and p99 versus 0 at all three sizes; 128 frames x 15 workers has the highest p99 of the parallel rows, 548.3 us, still well under 0 workers.)

`npm run soak:tracks -- 60 64 <frames> workers=N` (64 tracks: 32 sine + 32 instrument stand-ins, EQ+Comp on all, Reverb on 8; 3 phases steady / dynamic edits + 10 graph swaps / seek storm):
| frames | workers | misses (steady/dynamic/seek) | overruns | cpu avg | cpu peak | worst join |
|---|---|---|---|---|---|---|
| 64 | 0 | 0/0/0 | 0 | 27.26 % | 68.98 % | - |
| 64 | 4 (auto) | 0/0/0 | 0 | 11.53 % | 32.54 % | 102.9 us |
| 128 | 0 | 0/0/0 | 0 | 27.41 % | 64.47 % | - |
| 128 | 8 (auto) | 0/0/0 | 0 | 8.05 % | 43.09 % | 160.2 us |
Refused edits 5-6 per run in both modes (`setInsert t61: unknown track`: the soak edits a track its own graph swap just removed; known, not engine output). Working set 35 MB (0 workers) vs 44 MB (pool node buffers).
Decision: no regression of p99, peak CPU or misses at 64 and 128 frames -> Auto enabled.

## Findings / deferred risks
- With workers, the soak's worst blocks at 128 frames are ~1.1 ms of mix (score <= 0.55 of the 2.67 ms budget) versus 1.7 ms at 0 workers; worst join 160 us. Barrier spin still has no timeout (DAW-MC2 decision).
- Auto counts physical cores as logical / 2 (Node has no physical count); on CPUs without SMT this under-counts (safe direction).
- Real-device (Scarlett Solo 3rd gen, ASIO) multicore soak not run here; ASIO real-driver test stays gated (`MM_ASIO_OPEN=1`, QUIET).
- planning/design/UX-ORGANISATION-MAP.md is regenerated by `npm run ui:inventory` with a large unrelated diff; not committed (outside this task).

## Follow-ups
- 3516b1-UIREVIEW-DAW-MC2b.md (queued, runs next).

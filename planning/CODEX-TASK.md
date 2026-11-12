## STATE (updated 2026-11-11T21:40 by claude-opus)
Last commit: (cp2) DAW-MC2b cp2: Settings > Audio "Processing threads" (a4dcfdb9 = cp1)
Done: cp1, cp2 (harness planning/app/checks/mc2b-processing-threads.mjs 20/20, shots mc2b-threads-<theme>-1366x768.png)
Next action: cp3 help page docs/help/music (Processing threads) + real shots + feature inventory row; then cp4 QUIET measurement
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: DAW-MC2b
Release: 1.6.11
Lane: A
Size: medium
Depends: DAW-MC2
Owns: native/audio-service (RtEngine.h instrument sources in nodes, rt_test), src/shared/engineWorkers.ts, src/main/audioIpc.ts, src/preload/index.ts, src/renderer (Audio device setup "Processing threads" control), test/, docs/help
Must-not-touch: native/third_party

## Goal
Finish DAW-MC2 (EP-1 multicore graph): expose the "Processing threads" setting, measure on a QUIET PC, enable auto only if the numbers allow it, and move instrument rendering into graph nodes. Read planning/reports/DAW-MC2.md and docs/spec/2026-11-11-multicore-audio-graph.md Â§8a first.

## Checkpoints
1. Instrument sources inside nodes: a track's `MonoSource::renderMono` runs in `renderTrack` (its own node, so on the worker that claims it) instead of serially in `prepareMonoSources` (keep the owner/rate/finite checks and `sourceFailures`; a source shared by the outgoing and current graph in a crossfade must still render once per block â€” render it in the current graph's node and let the outgoing graph read that buffer, or keep those few serial). Done when: rt_test ALL PASSED at 0/1/3 workers incl. the instrument tests, multicore parity bit-identical, test:native passes.
2. Settings UI: "Processing threads" in Settings > Audio (Audio device setup, or the EP-4 Performance panel if 3565 has landed): Auto (recommended) / 1 (single) / 2..(logical cores - 1); uses `audio:engineWorkers:get/set` via preload; a short line says it applies at the next device open; registered for Ctrl K search like other audio settings; design-system controls only; all themes. Done when: unit test for the control, harness check opens the dialog and sets 3 then reopens the device and `getEngineState.workers === 3`, shots in every theme at 1366x768.
3. Help page docs/help/music (multicore / Processing threads: what it does, Auto, when to lower it, identical output) + real shots; feature inventory row. Done when: page linked from help README, inventory test passes.
4. QUIET-PC measurement (create planning/QUIET per CURRENT-RULES, write FINISHED into it at the end): `npm run bench:mc -- 10` and `npm run soak:tracks -- 60 64 64 workers=N` / `... 128 ...` for N = 0 and the auto value. Enable auto (`AUTO_MULTICORE_ENABLED = true`, update its test) ONLY if p99/peak CPU and misses at 64 and 128 frames do not regress versus 0 workers; otherwise keep it dark and record the numbers. Done when: numbers in the report with the QUIET note.
5. Full npm test, test:native, build, MAP; report planning/reports/DAW-MC2b.md; queue 3516b1-UIREVIEW-DAW-MC2b.md (exists) runs after.

## Manager decisions (already made in DAW-MC2)
- Setting values: `auto | 0..15`; protocol 12 `setEngineWorkers`, applied only when the engine is not driven (next device open); output bit-identical for every count.
- Auto rule (DAW-MC1): 0 below 4 logical cores; min(physical - 1, 4) at <= 64 frames, else min(physical - 1, 8); physical = logical / 2 in main (Node has no physical count).
- Auto stays 0 (dark) until checkpoint 4's QUIET numbers allow it.
- No barrier spin timeout (a late node would race the next block); the spin is measured (`worstJoinUs`).
- The service's offline render keeps its single-thread engine (identical output); revisit only if export speed needs it.

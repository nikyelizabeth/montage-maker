## STATE (updated 2026-11-21 by claude-opus)
Last commit: a3088a324 1.6.11 audio: NATIVE-builtin-fx-live-and-export-wiring: saved built-in inserts ... play live and render in the mix export (claude-opus)
Done: 1, 2, 3, 4, 5, 6, 7 (all in a3088a324, 2026-11-12; ancestor of develop HEAD 9b7622437 verified). This promotion was a stale re-promotion: closed without code changes; re-check 2026-11-21: builtinFxWiring + musicAvailability 8/8 pass.
Next action: none (task done; follow-up 3589aa was queued by the original session).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: NATIVE-builtin-fx-live-and-export-wiring
Release: 1.6.11
Lane: A
Size: medium
Depends: PLAN-DAW-built-in-effects
Owns: src/shared/audioPlayback.ts, src/shared/audioGraph.ts, src/shared/audioRender.ts, src/shared/music/availability.ts, src/main/audioEngine.ts, src/main/audioPlaybackIpc.ts, native/audio-service/src/RtEngine.h, native/audio-service/src/Main.cpp (graph/insert parsing only), native/audio-service/src/ParallelGraph.h (insert spec only), test/ (new + insert/availability tests), docs/help/ (music mixer page, insert paragraph)
Must-not-touch: src/shared/audioInserts.ts parameter tables (format: 3589b), src/shared/music/model.ts validation, native/third_party, renderer UI (3589h, MX5c)
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/musicAvailability.test.ts + new test/builtinFxWiring.test.ts; `npm run test:native` (mm_rt_test, mm_dsp_test, mm_pdc_test) via planning/hw.ps1 test-native; full npm test + build before the last commit

## Goal
PLAN-DAW-built-in-effects step 1 (no format change). The engine already has 8 built-in insert types in `native/audio-service/src/Dsp.h` (`FxType` Eq, HighPass, LowPass, Compressor, Limiter, Gate, Delay, Reverb; `Chain`, `InsertParams`) and a `setInsert` protocol request (`src/main/audioEngine.ts:90`), but NOTHING sends the project's saved `track.inserts` / `master.inserts` to the engine: live playback ignores them and `musicRenderRefusal` (`src/shared/music/availability.ts:9`, 'Saved insert effects') refuses mix export. A musician without plugins cannot mix. Make the saved built-in inserts audible in live playback AND in offline mix export, identical in both.

## Checkpoints
1. Graph: `sectionToGraph` / `buildGraphDescription` carry each track's and the master's built-in insert chain (type id, bypass, mix, params) into the graph the engine loads; `setGraph` applies them atomically with the existing crossfade (no glitch on publish). Insert edits during playback go through the existing `setInsert` path (no full graph rebuild per knob move). Done when: a new pure test shows a section with inserts produces the expected graph insert specs (master + 2 tracks, bypassed and reordered chains), and `chainProblem` still guards the input.
2. Offline render: the native offline mix render (and stems, bounce-in-place via `derivedAudio.ts`, which already documents "through the track (â€¦ inserts)") runs the same `Chain` code. Remove 'Saved insert effects' from `musicAudioLimitations` ONLY for the 8 known built-in types (plugin slots keep their own rules). Done when: `test/musicAvailability.test.ts` is updated (inserts no longer refuse; an unknown future type still refuses) and passes.
3. Null test: native fixture renders a 3-track song with EQ + compressor + limiter + delay + reverb on tracks and master, once offline and once through the real-time path (null device, 64/128/512 frames). Done when: offline == RT bit-identical (or max |diff| <= 1e-6 with the reason written if the RT crossfade start differs), quoted from real native output.
4. Latency: the limiter look-ahead (`latencyFor`) is reported to PDC (DAW-E6 `Pdc.h`) so a limited track stays aligned with dry tracks. Done when: a native fixture shows the impulse on a limited track lands on the same sample as on a dry track (live and offline).
5. Multicore: when the parallel graph (`ParallelGraph.h`, DAW-MC2) is active, inserts give bit-identical output at 0/1/N workers. Done when: fixture passes at 0, 1 and 3 workers (skip with a note if MC2 is not on develop yet).
6. RT safety: no allocation, lock, IPC or disk wait in the callback when chains change (reuse the atomic `InsertParams` publishing). Done when: the existing allocation-counting harness in mm_rt_test reports 0 allocations during a chain change under playback.
7. Help: the mixer help page says truthfully which built-in effects play and export now. DAW-FEATURE-MATRIX row E "Insertsâ€¦" updated (export no longer refuses). Report planning/reports/NATIVE-builtin-fx-live-and-export-wiring.md, Status: done.

## Rules
Native/RT change: consult `senior-engineer` once on the written wiring design before coding (sonnet). Never weaken parity or RT-safety tests. Saved projects stay byte-identical on load/save (no format change in this task).

## Manager decisions (PLAN-DAW-built-in-effects, claude-opus 2026-11-12)
- Wiring the 8 EXISTING types first gives musicians a working mix in 1.6.11 even if the format-v2 gate (3589b) waits on the manager.
- Plugin insert slots (DAW-E2/E5) keep their own path; built-in inserts run BEFORE plugin slots as `pluginState.ts:75` already documents.

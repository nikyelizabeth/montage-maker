## STATE (updated 2026-11-12T21:55 by claude-opus)
Last commit: (this commit) 1.6.11 audio: NATIVE-builtin-fx-master-latency-and-heavy-pool
Done: 1, 2, 3
Next action: none (task done); follow-up planning/queue/3589aab-NATIVE-output-latency-ts-and-master-plugins.md
Failing: mm-rt-test "queue stress and flood: audio kept running during the flood" (pre-existing thread-sleep timing, 8-9 blocks in 100 ms; also in 3589a/3ad3d7cd)
Files in progress (uncommitted): none of this task (other dirty planning files belong to the runner/other lanes)

# Task

Status: done
Output: see git log (1.6.11 audio: NATIVE-builtin-fx-master-latency-and-heavy-pool)
Model: opus
Agents: claude-opus
Id: NATIVE-builtin-fx-master-latency-and-heavy-pool
Release: 1.6.11
Lane: A
Size: small
Depends: NATIVE-builtin-fx-live-and-export-wiring
Owns: native/audio-service/src/RtEngine.h (setGraph chain apply, heavy pool, master latency report only), native/audio-service/src/OfflineRender.h (pre-roll only), native/audio-service/src/Main.cpp (getPdc/renderOffline reply fields only), native/audio-service/test/rt_test.cpp, test/native/audioRenderNative.test.ts, docs/help/music/view-modes.md (insert paragraph)
Must-not-touch: src/shared/audioInserts.ts parameter tables, src/shared/music/model.ts, renderer UI, native/third_party
Tests: typecheck; `npm run build:native`; mm-rt-test (planning/hw.ps1 test-rt); mm-pdc-test (`npm run test:pdc`); node --import ./test/ts-hooks.mjs --test test/native/audioRenderNative.test.ts; full npm test + build before the last commit

## Goal
Two residual risks left by 3589a (NATIVE-builtin-fx-live-and-export-wiring, report planning/reports/NATIVE-builtin-fx-live-and-export-wiring.md):
(a) A **Limiter on the Master** (look-ahead `mmdsp::limiterLook`, 72 samples at 48 kHz) delays the whole mix. PDC only aligns tracks, so the exported file starts 72 samples late against the timeline (live is equally late, so live == offline still holds). For Music Video sync the export must start at the song start.
(b) Delay/reverb buffers (`Engine::claimHeavy`, 8 per engine) are attached per chain position and never returned, so a long live session that moves delays/reverbs between tracks/positions can hit "no delay/reverb buffer left" although the project itself uses <= 8.

## Checkpoints
1. Master latency in the export: the offline render also drops the master chain's look-ahead (pre-roll = PDC total + master chain latency); live reports the same total through getPdc so video sync can use it. Done when: an rt_test fixture with a master limiter shows the export's first impulse at the timeline sample and live at +latency, and the 3589a live == offline null test still holds after the documented shift.
2. Heavy pool reuse: a position whose type no longer needs a buffer gives it back to a free list once the audio thread can no longer read it (after the swap/setInsert is applied and 2 blocks rendered, the same rule as plugin inserts), zeroed before reuse on the control thread. Done when: an rt_test fixture moves a reverb across 12 tracks one after another (never more than 8 at once) without refusal, with 0 allocations on the audio thread and bit-identical output to a fresh engine for the final layout.
3. Help paragraph updated (master limiter + delay/reverb limit), report planning/reports/NATIVE-builtin-fx-master-latency-and-heavy-pool.md, Status: done.

## Rules
Native/RT change: never weaken parity or RT-safety tests; no allocation, lock or wait in the callback. Saved projects unchanged (no format change).

## Manager decisions (from 3589a, claude-opus 2026-11-12)
- Chains travel inside the graph (GraphSpec::chains, authoritative for protocol graphs); offline renders mix Main's lastSpec, which setInsert patches. Keep that single source of truth.
- Master latency is compensated by dropping pre-roll in the export (safest: no change to live timing, which video sync already reads from getPdc).
- Heavy buffers are reused, never freed while the engine lives (memory stays pinned for RT safety).

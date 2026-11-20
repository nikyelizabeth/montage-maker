## STATE (updated 2026-11-19 by claude-opus)
Last commit: 9ec72218d UIREVIEW-ST6c2-send-mtc: stale re-promotion closed, already done 2026-11-13 (d84971f63 PASS; polish 3587cc1p in queue-hold); STATE and Status done (claude-opus)
Done: stale re-promotion closed. NATIVE-builtin-fx-master-latency-and-heavy-pool (3589aa) was finished in cfc8b7c3c on 2026-11-12: cp1 master look-ahead dropped from export pre-roll (getPdc masterSamples/outputSamples, renderPull preRollSamples), cp2 heavy delay/reverb buffers retired after 2 blocks, zeroed and reused, cp3 help paragraph + report planning/reports/NATIVE-builtin-fx-master-latency-and-heavy-pool.md (Result: done; rt_test 0/1/3 workers green, audioRenderNative 16/16, test:pdc ok, npm test 4299/4303 with 1 pre-existing rt flood timing, build ok). Follow-up 3589aab already queued.
Next action: none; runner picks the next queue file. Manager: delete stale planning/queue/3589a-NATIVE-builtin-fx-live-and-export-wiring.md (done) and any 3589aa queue copy so they are not re-promoted.
Failing: none (no code changed; no tests run for this closure)
Files in progress (uncommitted): none of mine. Pre-existing dirty paths (CODEX-LOG.md, planning/app/checks/*, planning/app/shots/*, deleted ALERT-A-stray-renderer-music-folder.md, etc.) left uncommitted.

# Task

Status: done
Output: already done (cfc8b7c3c)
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

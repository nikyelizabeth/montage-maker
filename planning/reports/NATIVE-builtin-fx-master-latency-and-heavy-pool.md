# NATIVE-builtin-fx-master-latency-and-heavy-pool (3589aa)
Agent: claude-opus
Result: done
Date: 2026-11-12

## Journey status
Music Studio mix without plugins, export to Music Video: a **Limiter on the Master** no longer shifts the exported mix
72 samples (1.5 ms at 48 kHz) late against the timeline. The export starts on the song start again, and live playback
reports the extra delay. Moving Delay/Reverb inserts between tracks, or deleting tracks that have them, no longer uses up
the 8-buffer pool for good. No journey stage regressed: npm test totals are the same as 3589a's.

## What / why
Fixes two risks left by 3589a (report planning/reports/NATIVE-builtin-fx-live-and-export-wiring.md):

1. **Master latency** (cp1)
   - `Controller::masterLatency()` = look-ahead of the master's built-in chain. A bypassed limiter keeps its latency, the same rule as on tracks.
   - `Controller::outputLatency()` = `pdcTotal() + masterLatency()`.
   - `OfflineRender::prime` now drops `outputLatency()` frames instead of `pdcTotal()`. This follows the Manager decision: compensate in the export and leave live timing unchanged.
   - `getPdc` (and the pdcChanged event body) adds `masterSamples` and `outputSamples`. `totalSamples` keeps its meaning (track PDC), so the mixer's PDC display and existing tests are unchanged. `outputSamples` is the number video sync should use.
   - The `renderPull` reply that ends a render adds `preRollSamples`.
2. **Heavy pool reuse** (cp2), in `Engine` (RtEngine.h)
   - A position whose new type needs no buffer is recorded with `retireHeavy(ci, pos)`. The calls are in `setInsert` and `applyChain`.
   - `collectHeavy()` runs on the control thread from `claimHeavy`/`heavyFree`. It detaches the buffer (`heavy.exchange(nullptr)`), zeroes it and puts it on a spare list. This happens only once **2 more blocks** have rendered AND **kMaxBlock + kSlewSamples more frames** have rendered. The frame condition covers the block that was running plus the whole 256-sample removal glide: a removed reverb keeps running until its wet level reaches 0, so detaching at the 2-block mark alone could cut the tail with a click at 64-frame buffers.
   - The time base is a new `framesDone` atomic (release add per block, next to `blocksDone`: no lock or wait on the audio thread).
   - If a position needs a buffer again before then, it keeps its own buffer.
   - Buffers are never freed while the engine lives (memory stays pinned; Manager decision).
   - **Removed tracks**: `Controller::releaseUnusedChains()` runs at each authoritative `setGraph`. It empties delay/reverb positions on slots no graph uses any more. It only acts when the committed graph is the only one alive (applied, nothing fading or waiting).
3. **Dsp.h (one guard, outside the listed Owns)**
   - `Fx::process` now also resets when a delay/reverb type gets a *different* buffer (`curHeavy`).
   - Without this, the following can happen: a position goes Reverb → removed (glide ends, `cur` stays Reverb) → its buffer is reused elsewhere → the position gets Reverb again on another buffer. Its comb pointers would still point into the buffer another position now owns.
   - The check is limited to heavy types, so EQ/comp state is never reset by a buffer change. **Codex decision**: this is the minimal safe fix and the reuse would be unsafe without it; recorded as a deviation from Owns.
4. **Help**: `docs/help/music/view-modes.md`, Built-in insert effects paragraph. It covers the master limiter (heard about 1.5 ms late while listening, left out of the export, in sync with video) and the "8 Delay/Reverb at the same time" limit, and says removed or deleted ones free their place.

Saved projects are unchanged (no format change). No allocation, lock or wait was added on the audio thread.

## Commits
- (this commit) 1.6.11 audio: NATIVE-builtin-fx-master-latency-and-heavy-pool …

## Tests (real output)
- `npm run build:native`: ok, all targets built.
- `planning/hw.ps1 test-rt` (mm-rt-test, 0/1/3 workers):
  - `graph chains: 3-track song …` (master limiter + track limiter): block 64/128/512 offline vs real-time max |diff| 0 after the new pre-roll. The pre-roll is now 2 × 72: the track's PDC plus the master look-ahead.
  - `3589aa: master limiter look-ahead dropped by the export, reported live`: live shifted by 72 vs export max |diff| 0. Live impulse at 1000+72, export impulse at 1000. `outputLatency()` is 72, stays 72 when the limiter is bypassed, and is 0 with no master chain.
  - `3589aa: delay/reverb buffers reused …`: passes at 0/1/3 workers.
    - The reverb moves t0→t8, t1→t9, t2→t10, t3→t11, with 8 reverbs live at once; moves alternate between setInsert and whole graphs.
    - A claim before the time rule is refused; no move is refused after it.
    - 0 allocations on the audio thread.
    - The final layout is bit-identical to a fresh engine that had it from the start.
    - When 8 reverb tracks are removed, the 8 new delay tracks are refused until the time rule passes, then accepted with the reused buffers.
  - Summary line: `3 FAILED`. All 3 are `queue stress and flood: audio kept running during the flood (rt_test.cpp:283)`, one per worker count. That check is pre-existing thread-sleep timing: 8–9 blocks in 100 ms with Windows timer granularity. It was already noted in 3589a and 3ad3d7cd, and this change doesn't touch it.
- `npm run test:pdc`: all PDC tests passed.
- `node --import ./test/ts-hooks.mjs --test test/native/audioRenderNative.test.ts`: **16/16**.
  - The 3589a real-service test now asserts `getPdc` totalSamples 0 / masterSamples 72 / outputSamples 72.
  - It compares the live capture taken *after* advancing `outputSamples` frames with the export: floatHash identical.
  - A first attempt that located live at +72 failed: the reverb is time-variant from its own start. The capture-after-advance form is the correct documented shift.
- `npm run typecheck`: clean.
- Full `npm test` (tap): `# tests 4303 / # pass 4299 / # fail 1 / # skipped 3`. The single failure is `native real-time core: all headless tests pass`, i.e. the same flood timing check (the same 4299/4303 as 3589a).
- `npm run build`: ok.
- `npm run docs:map:check`: stale → `npm run docs:map` regenerated (digest line only).

In-app checks: none (native/export behaviour only, covered by service tests). No visual change.

## Residual risks / follow-ups
Follow-up file: planning/queue/3589aab-NATIVE-output-latency-ts-and-master-plugins.md.
- `PdcReport` in src/shared/audioProtocol.ts and the main-side `audioPdc.ts` don't carry `masterSamples`/`outputSamples` yet; they're tolerated as extra keys. A master-only chain change (setInsert on `@master`) emits no `pdcChanged`. Video sync, once it reads the output latency, needs both.
- Hosted VST3 latency on the **master** is neither compensated nor dropped by the export. This is pre-existing, the same class as this task; not in this task's Owns.
- With no device driving the engine (the service has no open device), retired buffers stay attached until audio runs: a refusal is possible, never unsafe. Main's plugin retire uses a `clockRunning` shortcut. The engine has no such signal, so the conservative rule was kept.

## Deviations
- `native/audio-service/src/Dsp.h` edited (3 lines, see 3) although not in Owns: required for safe reuse.
- `docs/MAP.md` regenerated (digest only).
- No senior-engineer or qa-engineer review: small native follow-up inside the existing design. The design was already reviewed in 3589a, and the Manager decisions fixed both approaches.

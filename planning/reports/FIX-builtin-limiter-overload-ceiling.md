# FIX-builtin-limiter-overload-ceiling — report

Agent: claude-opus
Result: done

## Journey status
Song with built-in effects (Music Studio → mixer → master limiter → export): 21/21 in the app; the stress stage (master limiter alone, four hot tracks ≈ +11 dB over -1 dBTP) now reads INFO at -1.063 dBTP (was FINDING at -0.69 dBTP). No journey stage regressed.

## Root cause
The limiter itself was never over its ceiling. `Chain::process` fades every newly set-up insert in from dry (wet 0 → 1 over 256 frames, `kSlew`). A fresh offline render (and a chain flush) sets every chain up anew, so the first 256 frames of each export mixed the *unlimited* dry signal back in. With hot material from frame 0 the dry path leaked straight past the ceiling.

Headless reproduction (new `testLimiterOverload` in `native/audio-service/test/dsp_test.cpp`, the same hot clip ×4 into the factory preset "Master limiter -1 dBTP" = ceiling -1, release 80 ms, input +2 dB, true peak):

| run | before | after |
|---|---|---|
| through a Chain (as the engine/export runs it), 128 and 480-frame blocks | sample peak **+7.907 dBFS**, true peak **+7.913 dBTP** (FAIL) | -1.050 dBFS / -1.050 dBTP |
| processor alone (Fx) | -1.050 / -1.050 | -1.050 / -1.050 |

(The app measured only +0.3 dB over because its clip is placed and rendered slightly differently; the headless case is the worst case, from frame 0.)

## Fix (Dsp.h, limiter only)
In `Chain::process`, a newly set-up **limiter** starts at its target dry/wet instead of fading in from dry. All other insert types keep the fade-in. No click: the limiter's dry path is a freshly cleared latency delay, so both the old and new behaviour output silence for the limiter's latency, then the new behaviour outputs limited audio rather than a dry/wet blend. Factory preset defaults unchanged (no look-ahead change needed: the processor already reaches the ceiling). No format/wire change, no allocation, PDC/latency unchanged.

Agent decision: the change sits in `Chain::process` (not inside `Fx::limit`) because that is where the leak is; it is conditioned on `FxType::Limiter` only, so it stays within "limiter only". Below 100 % dry/wet a limiter still mixes unlimited dry signal back in by design — stated in the help page.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/dspEngine.test.ts`: before fix `4 CHECK(S) FAILED` (numbers above); after fix `✔ native processors: all headless tests pass`, chain/processor -1.050 dBTP. Chain output hash unchanged (`daa8d99c964ce2c3`).
- CPU true-peak limiter 48 kHz / 128 frames: 1.294 % of one core (budget ≤ 3 %).
- `planning/hw.ps1 test-rt`: ALL PASSED at 0/1/3 workers; "graph chains ... offline == real-time" max |diff| 0 at 64/128/512; "insert add and remove are click-free" passes; no allocation in render.
- `planning/hw.ps1 test-native`: tests 120, pass 118, fail 0, skipped 2.
- `npm test`: tests 4716, pass 4710, fail 0, skipped 6.
- `npm run typecheck`: clean. `npm run build`: ok. `npm run docs:map` regenerated (4 lines).

## In-app check
`planning/hw.ps1 check planning/app/checks/song-with-builtin-fx.mjs`:
`INFO stress: master limiter alone, hot sum -> {"samplePeakDb":-1.064,"truePeakDb":-1.063}`; full chain export true peak -1.051 dBTP; `song-with-builtin-fx: 21/21 passed`.

## Docs
`docs/help/music/effects.md` Limits: overload caveat replaced by the measured bound (-1.06 dBTP at ≈ +11 dB overload) and the dry/wet < 100 % note.

## Files
native/audio-service/src/Dsp.h, native/audio-service/test/dsp_test.cpp, test/dspEngine.test.ts (diagnostic + section name), docs/help/music/effects.md, docs/MAP.md (regenerated), this report, planning/CODEX-TASK.md (STATE/Status), planning/CODEX-LOG.md.

## Follow-ups
None. Pre-existing untracked files left alone: native/audio-service/src/PluginHost.cpp.tail.txt, test/j2kProbe.scratch.test.ts (not mine, not committed).

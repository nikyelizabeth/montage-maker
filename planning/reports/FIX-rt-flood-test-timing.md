# FIX-rt-flood-test-timing (1.6.11, lane A)
Agent: claude-opus
Result: done

Journey: no user journey changes (test-only). Unblocks lane B's merge, which failed only on this native test.

## What / why
`native/audio-service/test/rt_test.cpp` "queue stress and flood" (parameter flood block) slept a fixed 100 ms after 10000 `setTrack` commands and then required `blocks > 20` from an audio thread that renders a 64-frame block and then `sleep_for(500 us)`.

Root cause (measured, not only load): on Windows `sleep_for(500 us)` rounds up to the system timer tick (~15.6 ms by default) unless another process has raised the timer resolution. Measured in this session: 21-22 blocks took 309-323 ms, i.e. ~15 ms per loop. So in 100 ms the thread renders ~6-9 blocks — exactly the 8-9 seen in the lane B integration logs. The old test only passed while some other process (browser, Electron, audio app) held a 1 ms timer resolution. Not an engine bug: the 10000 commands were accepted in 0 ms, the callback never stalled (slowest 64-frame callback 35-727 us), and the audio thread kept rendering after the last command.

## Change (test-only, no engine code)
- Replaced the fixed 100 ms sleep with a bounded wait: keep the audio thread running until it has rendered > 20 blocks in total AND >= 4 blocks after the last command, or 3 s elapsed.
- All existing assertions kept unchanged (final values won, blocks > 20, no allocation in the callback). Added one stricter assertion: >= 4 blocks rendered after the last command ("audio kept rendering after the flood (not stalled)") — the step-1 stall check, made permanent.
- Diagnostic line now prints blocks before the burst, at the last command, and the time waited.

## Tests (real output)
- `npm run build:native`: ok (rt_test.cpp recompiled, mm-rt-test.exe linked).
- `npm run test:rt` 3x: `ALL PASSED` each time. Flood lines, e.g.
  - run 1, 0 workers: `10000 parameter commands in 0 ms; slowest 64-frame callback 35 us over 21 blocks (0 before, 1 at last command, waited 317 ms)`
  - run 2, 3 workers: `... slowest 64-frame callback 323 us over 21 blocks (0 before, 1 at last command, waited 309 ms)`
  - run 3, 1 worker: `... slowest 64-frame callback 727 us over 22 blocks (0 before, 0 at last command, waited 315 ms)`
- Full `npm test`: `tests 4303, pass 4300, fail 0, cancelled 0, skipped 3` (previous commits had 1 failure: this rt flood timing).
- typecheck not run: no TypeScript changed.

## Follow-ups
- None required. Note for future RT tests on Windows: `sleep_for` below ~16 ms is not reliable without `timeBeginPeriod`; wait on a condition with a bound instead of a fixed sleep.

## Deviations
- None. Pre-existing dirty files left uncommitted (not mine): planning/reports/DAW-E8b.md, planning/reports/fidelity/music-arrange-*.png, native/audio-service/src/PluginHost.cpp.tail.txt (untracked), plus planning/app/shots and other planning files from git status at session start.

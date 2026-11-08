# QA-audio-lifecycle-reproduction
Agent: Claude
Result: partial

## Findings
1. **audioPump refused-chunk cleanup EPERM: root cause found and fixed.** `decodeToStereo` (`src/main/audioDecode.ts`) `finally` ran `child.kill()` (asynchronous) and returned without waiting for the process to close. `ClipPump.stream` calls `gen.return(0)` on failure, so the pump returned while ffmpeg still held the input WAV open; the test's `rmSync` of its TEMP dir then failed with EPERM even with 5x100 ms retries (D8a log: `EPERM ... mm-pump-HNXFpm`).
   - Fix: `await exited` after the kill (no sleeps, no retries, no swallowed errors).
   - Deterministic test added: `test/audioStream.test.ts` "decode: gen.return() resolves only after ffmpeg has exited..." (8 iterations: start, `return()`, delete input with `maxRetries: 0`). Before the fix it failed with the same `EPERM, Permission denied ... rmSync` signature; after, passes.
2. **audioProtected file-level failure:** already resolved by MT-F1 (peaks worker `terminate()` access violation 0xC0000005, see docs/FLAKY.md). Protected run in this task: passes in the combined run below. Not re-diagnosed.
3. **Native device-open `assert(l.ok)`: NOT reproduced, still open.** Not run here (needs the hardware lock via planning/hw.ps1 and long native suite); it is recorded as recurring in docs/FLAKY.md (D3c, D8a, PQ-8) even under the lock. Remaining risk handed to REVIEW/QA: capture the full failing reply on next occurrence (the service rescan-once and message-printing change from task 3424a is the recorded plan; its status was not verified here).

## Tests (actual output)
- `node --import ./test/ts-hooks.mjs --test test/audioStream.test.ts` before fix: `pass 15 / fail 1` (new test, EPERM).
- After fix, `audioStream + audioPump + audioProtected`: `tests 34 / pass 34 / fail 0`.
- `npm run test:repeat -- test/audioPump.test.ts 30`: `30/30 passed`.
- `npm run typecheck`: clean. `npm run docs:map`: regenerated (1057 files). Full `npm test`/native not run (partial).

## Touched modules
`src/main/audioDecode.ts` (decode teardown), `test/audioStream.test.ts`, `docs/FLAKY.md`, `docs/MAP.md`.

## Follow-ups
- Run native suite serialized via hw.ps1 and capture the reply if `assert(l.ok)` recurs.
- Full `npm test` at the next stage end.

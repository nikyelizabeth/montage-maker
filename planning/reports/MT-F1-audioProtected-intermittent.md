# MT-F1-audioProtected-intermittent
Agent: Claude
Result: done
Commit: e431d45 1.6.7 MT-F1: fix intermittent audioProtected failure (Claude)

## What / why
`test/audioProtected.test.ts` failed intermittently at file level with exit code 3221225477 (0xC0000005, access violation), no assertion failure, no stderr. Subtests 1-3 reported ok; the process died during subtest 4 (peaks worker).

## Reproduction (`npm run test:repeat -- <file> <runs> [outDir] [name-pattern]`)
- Full file: 1/30 failed (run 19). Subtests 3+4 only: 1/80 failed. Subtest 4 alone: 0/60 (rare, inconclusive).
- A/B with the test's TEMP/TMP/TMPDIR mutation disabled: still 2/250 failed, so the env mutation is not the cause.

## Root cause
`getPeaks` (src/main/audioPeaks.ts) called `worker.terminate()` in `finally` on every path, right after the idle peaks worker posted its result. Force-terminating the thread at that moment crashes node intermittently on Windows. Decode chunk buffers are fresh arrays (transfer is safe); AV/cleanup not involved.

## Fix
`getPeaks` sends `{op:'close'}` after the result; `peaks-worker.ts` closes its port and exits by itself; main awaits the `exit` event. `terminate()` only runs on error/abort paths. Test and assertions untouched (no skip/retry/quarantine).

## Evidence
- After fix: 400/400 (subtests 3+4), 30/30 full file.
- `npm run typecheck`: clean.
- Full `npm test`: tests 2303, pass 2302, fail 0, skipped 1 (pre-existing skip).
- docs/FLAKY.md: new row (also resolves the D8a "not established" audioProtected entry).

## Follow-ups / notes
- Task 3424v6 (audio process cleanup): the audioProtected component of the D8a failure is this cause; the audioPump TEMP EPERM cleanup in the same row is a separate, unproven item and stays open.
- Not run in the packaged Electron app (`?nodeWorker` path); `parentPort.close()` is standard worker behaviour and the unit path is covered.
- Pre-existing dirty planning/app/checks/*.mjs left untouched.

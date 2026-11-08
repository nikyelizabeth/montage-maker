# FIX-1.6.7-test-gaps
Agent: Claude
Result: done

## What
Closed the six test gaps deferred in REVIEW-1.6.7. Each test was written first; two exposed real defects, fixed minimally in the same change.

| # | Gap | Test (file) | Outcome |
|---|-----|-------------|---------|
| 1 | Lock during journal close/fsync; `stopping` phase | midiRecordingCapture.test.ts: slow close past deadline, close failure, flushForLock in `stopping` (resolves only if finished, throws otherwise) | passes; take is never reported finished with an unflushed tail |
| 2 | Overflow end reason | midiTakePlacement.test.ts: placed once, `closedBy: overflow`, `endReason: overflow`, not offered again | passes |
| 3 | Multi-route and out-of-punch | midiTakePlacement.test.ts: two routes to two tracks, note before punch-in dropped | passes |
| 4 | Replay guard after clip deletion | midiCaptureHost.test.ts + midiTakePlacement.test.ts | **defect**: `placeRecovered` ignored the on-disk marker once the in-memory set was cleared. Fixed (`isMidiTakePlaced` in midiTakePlacement.ts, used in midiCaptureHost.ts). Marker and journal survive. |
| 5 | Corrupt plain rolling copy | rollingBackup.test.ts | **defect**: `sealPlainRollingBackups` threw at the first corrupt copy, leaving later plain copies readable. Fixed in storage.ts: corrupt copy kept untouched, others sealed, summary error thrown. |
| 6 | 250 ms deadline, large take | midiRecordingCapture.test.ts: 5000-packet take (finishes or fails closed, flight settles) and slow-append variant (forced timeout, recovers interrupted) | passes |

## Touched modules
src/main/midiTakePlacement.ts, src/main/midiCaptureHost.ts, src/main/storage.ts; tests above. No change to encryption/keyring policy, RT audio, watcher/release scripts.

## Checks (real output)
- `node --import ./test/ts-hooks.mjs --test test/rollingBackup.test.ts test/midiRecordingCapture.test.ts`: 29 tests, 29 pass, 0 fail.
- `node --import ./test/ts-hooks.mjs --test test/midiTakePlacement.test.ts test/midiCaptureHost.test.ts`: 20 tests, 20 pass, 0 fail.
- `npm run typecheck`: clean.
- `npm test` (full): 2425 tests, 2424 pass, 0 fail, 1 skipped.
- `npm run build` not run (no renderer/build-affecting change; main-process only, typecheck clean).

## Follow-ups / deviations
- Manual real-device lock/kill mid-take and native soak stay with QA-1.6.7.
- Uncommitted files from before this session (planning/app/checks/*, docs/help image, GATE-MIDI report, CODEX-TASK.md staged) were left alone and not committed.
- Task file had no STATE block; one added.

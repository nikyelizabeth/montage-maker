# FIX-develop-scene3d-protected-temp

Agent: claude
Result: done

## Causes
1. `scene3d-export-main` "mm-nf3-*" leftover: NOT a plaintext protected temp. `mm-nf3-` is created only by `test/sceneDetect.test.ts` (`mkdtempSync(os.tmpdir(), 'mm-nf3-')`). The scene3d test asserted the shared OS temp dir was empty while node --test ran sceneDetect in parallel. Test-isolation leak. The product code (`stageModelAsScene`, `stageModelImport`) writes nothing to disk for protected models; the tests still assert that, now against a private empty temp root (`withPrivateTemp` sets TEMP/TMP/TMPDIR, asserts `os.tmpdir()` is that root, checks `readdir(root)` is empty, restores env). Security assertion kept, not weakened.
2. `live-track-service` "late timeout of a stopped worker": race, not a product bug. A fixed 15 ms sleep assumed worker 1 was forked and had the frame before `svc.stop()`; under load the async model check/init had not finished, so `killed` was `[]` (reproduced once this session at line 121). Fixed deterministically: the fake worker 1 resolves a promise when it receives the track frame and the test awaits that; request timeout is 5000 ms so no timer can fire from load. Test kept, not skipped.

## Files
test/scene3d-export-main.test.ts, test/live-track-service.test.ts (tests only; no src change).

## Evidence
- Reproduced live-track failure once (before the fix): `actual: [] expected: [1]` at live-track-service.test.ts:121.
- After fix: scene3d + live-track + sceneDetect together, 4 runs: 20/20 pass each, 0 fail.
- `npm run typecheck`: clean.
- Full `npm test`: tests 7231, pass 7219, fail 0, skipped 12.

## Deviations
Ran 4 repeat runs of the three files instead of 5 each (one command per Bash call rule); full suite green once.

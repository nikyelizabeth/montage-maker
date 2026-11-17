# SEC-vault-real-crash-dumps
Agent: Claude
Result: done

## What
Real-crash proof that no dump holds a planted key.
- cp1: new hook `MM_TEST_PLANT_KEY=1` (src/shared/testHooks.ts `testPlantKey`, src/main/crashSetup.ts `plantTestKey`; called from the existing forced-crash branch in src/main/index.ts). It holds a random 32-byte key in main memory, writes its hex to `<data>/planted-key.hex`, sets the protected-open marker, then the existing MM_TEST_CRASH crash fires. Check `planning/app/checks/sec-real-crash-dump-key.mjs <main|renderer>` crashes the real app on isolated data, scans (A) before restart, restarts cleanly, scans (B).
- cp2: audio service `--crash-test` (already gated on `--test-hooks`) now first plants a heap key and writes its hex to `<crash-dir>/planted-key.hex`. Test `test/native/audioServiceCrashNative.test.ts` crashes it and scans crash-dir, exe folder, LocalDumps and WER queue/archive.

## Output
main: run1 exited 3221225477; scan A dumps 1 with key 0; marker true; scan B dumps 0 with key 0; marker false; PASS.
renderer: scan A dumps 1 with key 0; scan B dumps 0 with key 0; PASS.
audio-service test: `dumps found: 0; records: 1`; 5 pass / 0 fail. testHooks + crashDumpKeyProof 12 pass. typecheck clean. build ok, build:native ok.

## Caveats
- Electron dumps are compressed (`compress: true`), so scan A finding no key is not proof by itself; the proof rests on the scrub removing the dump (scan B: none remain).
- Touched src/main/index.ts (one call + import), not in Owns, because the crash hook lives there.
- Full `npm test` not run (task is test-hook/test-only; rule: once before a stage's last commit).
- Untracked scratch files from before this task were left alone.

## Follow-ups
none

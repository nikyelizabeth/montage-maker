# FIX-vault-lease-recordingLock-test

Agent: claude-opus
Result: done
Journey status: no journey affected (test only; recording lock safety guarantee unchanged and still tested).

## What / why
Key-vault commit 2619c406c changed `TakeWriter.pinned` from a raw key `Buffer` copy to a `KeyHandle` lease from
`cryptoBackend.leaseCopy/lease`, wiped by `cryptoBackend.release`. `test/recordingLock.test.ts` "writer-only lock fallback
cannot pin another domain or keep its copy after close" still read `pinned` as a Buffer (`copy.every is not a function`).

No product bug: `TakeWriter.unpin()` (called by finish/abandon) calls `cryptoBackend.release`, which zeroes the leased copy and
deletes the slot. So only the test changed; `src/` untouched.

The test now asserts the same guarantee through the backend, and slightly more than before:
- flush key for another domain (APP_DOMAIN) is NOT pinned (`pinned === null`) and the write is refused as locked;
- a malformed (3-byte) flush key for the right domain is NOT pinned and the write is refused;
- the matching domain key is leased: handle domain = DOMAIN, `cryptoBackend.isLive(handle)` true;
- the lease holds a private copy (the backend slot's key buffer is a different object with equal bytes);
- after `abandon()`: writer drops the lease, `isLive(handle)` is false, `sealDirect(handle, ...)` throws `RevokedError`,
  the leased copy's bytes are all zero, and the caller's key is untouched (still non-zero).
The private slot is read only in the test (same as the old test read the private `pinned` field).

## Other failures from b2f69ba39 / 2619c406c
None found. Full suite run 1 had one other failure, `test/polySynthNative.test.ts` "native test binary is stale: run npm
run build:native" (native sources changed by the convolution-reverb commits 14e32b76a; not related to the vault change).
Fixed by running `npm run build:native` (mm-synth-test.exe relinked); the test then passed (1/1). No native source change.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/recordingLock.test.ts`: tests 12, pass 12, fail 0.
- recordingLock + cryptoBackend: 19/19; cryptoBackend + recordingStore + midiRecordingStore + securityVault: 61/61;
  audioRecording + midiRecording + recordingStartStop + recordingProtectionCopy: 31/31.
- `npm run typecheck`: clean.
- Full `npm test` run 1 (before build:native): tests 4979, pass 4971, fail 1 (polySynthNative stale binary only).
- Full `npm test` run 2 (after build:native): tests 4979, pass 4972, fail 0, skipped 7 (exit 0).
- Full `npm test` run 3: tests 4979, pass 4972, fail 0, skipped 7 (exit 0).

## Notes
- Untracked, not mine, not committed: `native/audio-service/src/PluginHost.cpp.tail.txt`, `test/j2kProbe.scratch.test.ts`
  (empty scratch, already listed for manager delete by FEATURE-jpeg2000 task). Many dirty planning/ files from other
  sessions were left alone.
- Manager: delete `test/j2kProbe.scratch.test.ts`, `native/audio-service/src/PluginHost.cpp.tail.txt` (not created here).
- For SEC-key-vault-process: every checkpoint commit must run the FULL npm test, not only typecheck (task note).

## Commits
One commit: test/recordingLock.test.ts + this report + CODEX-REPORT/LOG/TASK (see git log, subject "FIX-vault-lease-recordingLock-test").

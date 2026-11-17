# SEC-key-vault-process-cp2f (session 2026-11-14)
Agent: Claude
Result: done

## Final (2026-11-14)
cp4 residual closed: the vault excludes its key slab from WER dumps (WerRegisterExcludedMemory, resolved dynamically from wer.dll) on top of debugger detection (exit 12) and the crash handler (exit 13, no dump). Evidence: `npm run build:vault` ok; test/vaultClient.test.ts 7 pass / 0 fail / 1 skipped (bench); full `npm test` 5070 tests, 5062 pass, 0 fail, 8 skipped. Not verified: a real WER dump scan (the crash filter stops WER from running, so the exclusion is defence in depth only). Remaining vault chain: separate tasks s3g/s3h/s3ca. Manager: delete test/vaultPing.scratch.test.ts.

## This session
Manager 13:36 urgent item: the vault throughput budget was a benchmark inside npm test and blocked lane-B merges under load.
- test/vaultClient.test.ts: throughput test now runs only with MM_VAULT_BENCH=1; added a pipelined openChunks correctness test (no timing) that stays in npm test.
- package.json: `npm run bench:vault`.
- Commit 12b67d290.

## Session 2: cp3-b-1 (commit cac70780e)
- `cryptoBackend` is now a facade; `installCryptoBackend` swaps the implementation and refuses while any handle is live (handles never cross backends); every swap is logged. `liveCount()` added to the interface.
- `src/main/vault/selectBackend.ts`: launches mm-vault, installs VaultCryptoBackend; JS fallback only when `confirmJsFallback` (explicit user choice) returns true, otherwise it throws (no silent downgrade).
- Tests: test/selectBackend.test.ts 3/3; recordingLock 14/14 (reaches the backend through the facade); full npm test 5025 tests / 5015 pass / 2 fail (homeProjectFiles perf under 8-way load, passes solo at 16.7 ms; recordingLock, fixed afterwards) / 8 skipped; typecheck clean; MAP regenerated.
- Not done: wiring into app startup/unlock (exe packaging path + unlock-prompt dialog), pipelined chunk calls in chunked.ts, MMENC2 KAT corpus, wrap/unwrap/KDF move, cp4 process DACL. Manager: delete test/vaultPing.scratch.test.ts.

## Evidence
- typecheck clean.
- test/vaultClient.test.ts (default): 5 pass, 1 skipped (bench).
- `npm run bench:vault`: single 248 MB/s, pipelined x8 512 MB/s, JS open 714 MB/s; 300 MB/s budget met by the pipelined path; 6/6 pass.
- Full npm test: 5022 tests, 5014 pass, 0 fail, 8 skipped.

## Not done
cp3-b (runtime backend selection at unlock, pipelined chunked.ts, MMENC2 KAT corpus, wrap/unwrap/KDF move), cp4 process DACL. Single-round-trip rate (248 MB/s) is below 300; the design's shared-memory fallback is only needed if the pipelined path regresses.
Manager: delete test/vaultPing.scratch.test.ts.

# SEC-key-vault-process-cp2f (session 2026-11-14)
Agent: Claude
Result: partial

## This session
Manager 13:36 urgent item: the vault throughput budget was a benchmark inside npm test and blocked lane-B merges under load.
- test/vaultClient.test.ts: throughput test now runs only with MM_VAULT_BENCH=1; added a pipelined openChunks correctness test (no timing) that stays in npm test.
- package.json: `npm run bench:vault`.
- Commit 12b67d290.

## Evidence
- typecheck clean.
- test/vaultClient.test.ts (default): 5 pass, 1 skipped (bench).
- `npm run bench:vault`: single 248 MB/s, pipelined x8 512 MB/s, JS open 714 MB/s; 300 MB/s budget met by the pipelined path; 6/6 pass.
- Full npm test: 5022 tests, 5014 pass, 0 fail, 8 skipped.

## Not done
cp3-b (runtime backend selection at unlock, pipelined chunked.ts, MMENC2 KAT corpus, wrap/unwrap/KDF move), cp4 process DACL. Single-round-trip rate (248 MB/s) is below 300; the design's shared-memory fallback is only needed if the pipelined path regresses.
Manager: delete test/vaultPing.scratch.test.ts.

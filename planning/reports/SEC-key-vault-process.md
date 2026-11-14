# SEC-key-vault-process: checkpoints 1 and 2a (part 1)
Agent: Claude
Result: partial (cp2a part 1 done; rest of the chain remains, Status stays ready)

## Checkpoint 1: senior-engineer design review (sonnet): verdict APPROVE WITH CONDITIONS
Approved by the manager 2026-11-14 (planning/approvals/SEC-key-vault-process-cp1-APPROVED.md). Blockers: (1) keyFor returns raw Buffers, replace with handleFor behind one CryptoBackend; (2) appKey must become a handle; (3) JS fallback never silent; (4) do not copy the audio-service pipe pattern (no DACL/PID check). Full decisions: key placement in vault, epoch revocation, strict-vault setting (OFF by default per manager condition 2), 300 MB/s gate, Argon2 reference + BSD-2 scrypt, process DACL, protocol sketch (frame `u32 len | u8 op | u32 reqId | payload`).

## Checkpoint 2a part 1 (this session)
- New `src/main/vault/cryptoBackend.ts`: `KeyHandle {h, epoch, domainId}`, `RevokedError`, `CryptoBackend` interface (adopt, revoke, isLive, sealChunk, openChunk) and `JsCryptoBackend` (HKDF per-file key cache of 64, wiped on revoke; format identical to chunked.ts MMENC2: AAD = header, nonce passed by caller). No change to MMENC2, wrap formats, DomainWrap or KDF params.
- `Keyring.handleFor(id, scope)` (same scope rules as keyFor) and `cryptoBackend.revoke(id)` on every lock before the key is zeroed. `keyFor` is unchanged so nothing breaks while callers migrate.
- `test/cryptoBackend.test.ts` (4 tests): backend seal read by `decryptChunked` and the reverse, tamper / wrong last flag / short input fail with no plaintext, revoke + epoch, handleFor follows lock and scope.
- Known gap (blocker 2, next): APP_DOMAIN handles are keyed by buffer identity of `appKey()`, and app lock does not revoke yet.

## Tests (real output)
`node --import ./test/ts-hooks.mjs --test test/cryptoBackend.test.ts test/keyring.test.ts`: tests 20, pass 20, fail 0.
`npm run typecheck`: clean. `npm run docs:map` regenerated MAP. `npm run lint:boundaries`: only pre-existing warnings.
Full `npm test` not run (last commit of the stage not reached).

## Not done
cp2a part 2: migrate the 45 `keyFor(` call sites in 16 files (chunked, library/*, jobs, proxies, audio*, projects, index) to handles; appKey handle; lint ban of keyFor outside keyring/JS backend. cp2b: `native/vault/` skeleton, authenticated pipe, throughput benchmark. cp3, cp4 as in the task.
Follow-up queue file: none created (task still Status: ready and continues from STATE).

## Commits
See git log (subject ends with `(Claude)`).

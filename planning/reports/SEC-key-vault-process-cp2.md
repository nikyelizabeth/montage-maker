# SEC-key-vault-process-cp2 (session 2026-11-14)
Agent: Claude
Result: partial

## Done
- cp2a part 2a: `src/main/chunked.ts` takes `DomainKey = Buffer | KeyHandle` in encryptChunked, decryptChunked, encryptFile, reencryptFile, ChunkedWriter.create, EncryptedReader.open (keyFor callback may return a handle), decryptFile. Handle path goes through `cryptoBackend` (no key bytes in chunked.ts); raw-key path unchanged. A revoked handle surfaces `RevokedError`, any auth failure stays `IntegrityError`. MMENC2 format untouched.
- Test: `test/cryptoBackend.test.ts` new interop test (handle <-> raw-key files, writer/reader, revoke).
- Evidence: `npm run typecheck` clean; `node --import ./test/ts-hooks.mjs --test test/cryptoBackend.test.ts test/chunked.test.ts` -> tests 17, pass 17, fail 0.
- Commit: 1fcf9d569.

## Not done (next sessions)
- Switch the ~45 `keyring.keyFor` call sites to `handleFor` module by module (library/service, transfer, protect, outputs, access, store; jobs; proxies; projects; audio*), appKey as handle, lint-ban keyFor outside keyring + JS backend.
- cp2b skeleton/pipe/benchmark, cp3, cp4.
- Full npm test not run (not the last commit of the task).

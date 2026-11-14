# SEC-key-vault-process cp3-b-2b-ii-b-2a: password KDFs inside mm-vault
Agent: Claude
Result: partial (task continues: wrap/unwrap under a KDF handle, keyring rewire, cp4 process DACL)

## What
- `native/vault/src/main.cpp`: new op `OP_KDF` (11). Own implementations of Argon2id v1.3 (RFC 9106; BLAKE2b, H', compression G, data-independent addressing for pass 0 slices 0-1, secret K = context) and scrypt (RFC 7914; Salsa20/8, PBKDF2 single iteration over the existing CNG HMAC). Parameter limits mirror `kdf.ts` (`isAcceptedArgon2`, legacy scrypt 64 MiB cap, Argon2 salt >= 8 bytes). The 32-byte result is adopted into the locked key slab and only a handle is returned, so a KEK never crosses the pipe.
- `src/main/vaultClient.ts`: `argon2id()` / `scrypt()` (synchronous like the rest of the client; they block while the KDF runs).
- `test/vaultKdf.test.ts` (3 tests): vault output equals hash-wasm Argon2id (m 32..65536 KiB, t 1..3, p 1..4, context, 200-byte password, non-ASCII) and node scrypt (N 16..2^15, r 1..8, p 1..4). Equality is proven through an AES-GCM known-answer seal under the handle since the key is never returned. Plus refusal tests (out-of-policy params, short salt) and liveness after refusals.
- `docs/DEPENDENCIES.md` row: no third-party code, no new licence; the approval's reference-code fallback was not needed.

## Evidence
- `npm run build:vault`: built `mm-vault.exe`.
- `node --import ./test/ts-hooks.mjs --test test/vaultKdf.test.ts`: tests 3, pass 3, fail 0.
- `npm run typecheck`: clean.
- Full `npm test`: tests 5036, pass 5028, fail 0, skipped 8.
- `npm run docs:map`: regenerated (2188 files).

## Residual risk / decisions (Codex decision: safest option)
- KDF scratch memory (32 MiB scrypt, up to 256 MiB Argon2) is wiped on return but not VirtualLock'd (exceeds the default working-set quota). Documented here; the password itself still originates in the JS process, as before.
- Argon2 at the default 64 MiB blocks the synchronous client about 0.2 s; the keyring rewire must run it off the main thread or keep the async JS path for the unlock flow. Deferred to 2b-ii-b-2b.
- No existing format, wrap layout or KDF parameter changed (approval condition 1).

## Not done / follow-up
- 2b-ii-b-2b: vault wrap/unwrap ops under a KDF handle with KAT on existing wrapped records, then rewire keyring/security; cp4 process DACL.
- Manager: delete `test/vaultPing.scratch.test.ts` (placeholder; agents cannot delete).

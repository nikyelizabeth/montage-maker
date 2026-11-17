# SEC-vault-session-key-wrap
Agent: Claude
Result: partial

## What
- native/vault/src/main.cpp: slab slots now hold key XOR HMAC-SHA256(per-launch session key, per-slot random nonce). All uses (derive, direct, wrap, dup, file key cache, adopt/import/generate) unmask into a stack buffer and SecureZeroMemory it right after. wipeAll also wipes session key and nonces. New test-only op 14 (slab scan) refused unless MM_VAULT_TEST_SLAB is set.
- src/main/vaultClient.ts: `testSlabContains`, op id. MMENC2 format and existing ops unchanged.
- docs/SECURITY.md: threat-model paragraph updated (session wrap done; limits stated: same process holds the session key).

## Tests (real output)
- `npm run build:vault` ok.
- vaultSlabWrap + vaultClient: 11 tests, 10 pass, 0 fail, 1 skipped (opt-in bench).
- vaultDumpScan + crashDumpKeyProof: 8 pass, 0 fail.
- `npm run typecheck`: clean. Full npm test not run (partial task; follow-up runs it).

## Checkpoints
1. Done: key absent from slab after import, seal/open, dup, revoke (test), crypto still byte-compatible.
2. Not done: vault real crash is proven (existing); real crash of main and audio service needs the app harness and an audio-service test hook. Queued: planning/queue/3710a-SEC-vault-real-crash-dumps.md.

Follow-ups: 3710a above. Deviations: none.

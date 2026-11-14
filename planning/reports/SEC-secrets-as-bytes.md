# SEC-secrets-as-bytes
Agent: Claude
Result: partial (follow-up planning/queue/3600s3da-SEC-secrets-as-bytes-rest.md)

## What / why
Secrets (PIN/password/master) travel as Uint8Array so they can be wiped; hash-wasm is called with bytes (no `toString` round trip).

## Commits
- 3682b1b38 cp1: `src/shared/secretBytes.ts`; `deriveArgon2/deriveScrypt/makeVerifier/checkVerifier/wrapKey/unwrapKey/wrapDomainKey/unwrapDomainKey` accept `string | Uint8Array`; callee wipes only arrays it created.
- c64bba96a cp2 (part): `security:unlock` primary + master as bytes end to end (preload wipes its copy, main `unlock()` wipes the received copy and any NFKC copy; legacy scrypt vault checked on raw bytes, newer wraps on NFKC bytes).

## Tests (real output)
- `npm run typecheck`: clean (after both commits).
- test/secretBytes.test.ts: 5 pass / 0 fail. test/securityUnlockBytes.test.ts: 3 pass / 0 fail (buffers zeroed after success and failure, non-ASCII password text vs raw bytes, master as bytes).
- keyring + securityVault + migration (cp1): 74 pass / 0 fail, includes the RFC 9106 Argon2 vector test. securityVault + secretBytes (after cp2): 32 pass / 0 fail.
- Full `npm test` / build not run (not the last commit of the task).

## Not done (in follow-up)
cp2 remaining channels (session/project/library/profiles/setters), cp3 renderer (SecretPad byte keypad, field clearing, harness check), cp4 lint test. Visual/harness check deferred with cp3.

## Deviations / decisions
Renderer sends raw UTF-8 and main normalises (keeps pre-D10 scrypt vaults matching what was typed). Preload inlines the TextEncoder (no runtime shared imports in the sandboxed preload). Dirty `planning/` tree on entry (runner files) left uncommitted except CODEX-TASK.md.

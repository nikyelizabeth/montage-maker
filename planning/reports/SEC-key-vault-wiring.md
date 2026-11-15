# SEC-key-vault-wiring
Agent: Claude
Result: done

## What / why
Finished cp4 wiring of the key vault (dark behind MM_KEY_VAULT=1, Strict vault still off, no re-encryption, MMENC2/aadOf/DomainWrap/KDF untouched).
- Launch integrity: `scripts/build-vault.mjs` writes `mm-vault.exe.sha256`; package.json ships it beside the exe; `verifyVaultExe` (src/main/vault/startVault.ts) refuses a mismatching exe, and a packaged build refuses a missing sidecar. A refusal goes through the existing explicit user prompt (Quit / Continue without the key vault); never an automatic fallback. Dev builds skip the check when no sidecar exists.
- Fail closed: `VaultClient.onDeath` fires once if the vault process exits while the client is open; `selectCryptoBackend` / `startVaultIfEnabled` take `onVaultDied`; index.ts passes `lock()`, so the user re-unlocks. Calls on a dead vault already throw.
- docs/SECURITY.md: key vault paragraph (includes the limitation that the sidecar hash does not stop someone who can write the install folder).
- docs/MAP.md regenerated.
Earlier checkpoints (cp1 KAT corpus, cp2, cp3, cp5) were already committed.

## Tests (real output)
- `test/startVault.test.ts` 4/4 pass (new hash-check test), `test/vaultClient.test.ts` + `selectBackend.test.ts`: 15 pass, 0 fail, 1 skipped (opt-in bench); new test kills the real mm-vault.exe: onDeath fires once, later calls throw, deliberate close does not fire it.
- `npm run typecheck` clean.
- Full suite: 2 failures. `linuxPackaging` (expected extraResources list) was caused by my sidecar entry; test updated, passes. `mediaOrder` "20 000 items" (403 ms vs budget under 8-way load) passes solo (224 ms).
- `npm run docs:map:check` was stale, regenerated.

## Not done / deviations
- The fallback prompt is a native dialog from the main process (not a renderer dialog); it appears at startup before any key exists.
- Not exercised in a packaged installer build (no dist run here); the sidecar packaging path is by config only.
- Lock on vault death uses the existing `lock()`; if the profile has no lock configured it follows that function's behaviour.

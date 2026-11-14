# SEC-key-vault-process-cp2f — cp3-b-2b-i (packaging)
Agent: Claude
Result: partial (task still has work: cp3-b-2b-ii onward)

What: mm-vault.exe is now packaged as `resources/vault/mm-vault.exe` (package.json win `extraResources`), the exact path `vaultExePath` resolves when packaged. `scripts/dist.mjs` runs `scripts/build-vault.mjs` before packaging (non-fatal with a warning, same pattern as the audio service). The vault stays dark (MM_KEY_VAULT=1 only).

Commit: 68008082d

Tests (real output): `npm run typecheck` clean. Full `npm test`: 5028 tests, 5020 pass, 0 fail, 8 skipped. test/linuxPackaging.test.ts updated to the new Windows resource list (it failed first, then passed).

Not done / for manager: release-auto.ps1 is runner-owned and was not edited; verify it packages through dist.mjs (or runs build:vault) so the exe exists in release builds. Remaining: pipelined sealChunks/openChunks in chunked.ts, KAT corpus of MMENC2 files, wrap/unwrap/KDF move, cp4 process DACL, unlock-prompt UI choice. Manager: delete test/vaultPing.scratch.test.ts.

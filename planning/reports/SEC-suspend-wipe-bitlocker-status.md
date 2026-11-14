# SEC-suspend-wipe-bitlocker-status
Agent: Claude
Result: partial (cp1 and cp3 done; cp2 real-hibernate harness and all-theme screenshot check moved to follow-up)

## What / why
- `Keyring.zeroAll()` (src/main/keyring.ts): synchronous wipe (listeners start their async cleanup, then every key is zeroed and forgotten).
- New `src/main/suspendWipe.ts` `bindSuspendWipe(power, deps)`, wired in `src/main/index.ts`: on `suspend`, zeroKeys first (same tick), then broadcast `power:suspend`, then the old orderly lock (`lock('sleep-lock')` + `lockForSleep()`), even if the wipe throws. `lock-screen` keeps the orderly lock only (process keeps running, so the folder "lock on sleep" setting still decides; Codex decision: safest not to override that user setting where there is no hibernation risk).
- New `src/main/diskEncryptionStatus.ts`: read-only `Win32_EncryptableVolume.ProtectionStatus` of the system drive via PowerShell/CIM (8 s timeout, no shell); any failure or non-Windows = `unknown`. IPC `security:diskEncryption` and `security:openDiskEncryptionSettings` (opens the fixed `ms-settings:deviceencryption` URI only), preload `security.diskEncryption/openDiskEncryptionSettings`, helpers in `store/library.ts`.
- UI: row "Windows drive encryption" on Security > Overview (`SecurityExtras.tsx`) with shared `Button` and a note on pagefile/hiberfil.
- Docs: docs/SECURITY.md section "Suspend, hibernation and drive encryption", help page docs/help/settings/sleep-and-drive-encryption.md, docs/MAP.md regenerated.

## Commits
- 55b807362 cp1. cp3 commit: see CODEX-LOG line.

## Tests (real output)
- `test/suspendWipe.test.ts` 3/3 (suspend: order wipe, pause, lock; keys zero and key buffer zero; lock-screen no forced wipe; failing wipe still locks), `test/keyring.test.ts` 16/16.
- `test/diskEncryptionStatus.test.ts` 2/2.
- typecheck ok. Full run: 4 failures all caused by my first UI version (IPC allowlist ratchet, raw button count, two securityDialogReauth tests with no `diskEncryption` mock); fixed by moving the IPC into `store/library.ts` and using shared `Button`; those three files re-run: 26/26 pass. Full `npm test` was not re-run after the fix and `npm run build` was not run.

## Not done
- cp2: opt-in real-hibernate harness (`MM_REAL_HIBERNATE_TESTS=1`, owner-attended); default emitted-event test exists (cp1).
- cp3: UI test of the new row in all themes (no screenshots taken).
- Row is a plain `<li>` in the existing summary list; no board exists for it.

Follow-up: planning/queue/3600s3ia-SEC-suspend-wipe-harness-and-theme-check.md

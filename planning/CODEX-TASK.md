## STATE (updated 2026-11-14 by Claude)
Last commit: (this commit) SEC-secrets-as-bytes cp1
Done: cp2 PARTIAL = security:unlock (primary PIN/password + master) crosses IPC as raw UTF-8 Uint8Array; preload wipes its copy, main unlock() wipes the received copy and the NFKC copy (nfkcBytes in main; legacy scrypt vaults still checked against raw bytes); text still accepted; test/securityUnlockBytes.test.ts 3/3, securityVault 29/29 unchanged. NOT yet bytes: session:unlock, project:unlockFile/recoverFile/protect/unprotect/changePassword, library:protect*/newSeparateFolder, profiles:*Hidden*, security:setPrimary/setMaster/setDecoy/authorize (auth strings), recovery key, questions; strings in projects.ts/profileRegistry.ts/library/protect.ts
Done: cp1 (SecretBytes in src/shared/secretBytes.ts; deriveArgon2/deriveScrypt/makeVerifier/checkVerifier/wrapKey/unwrapKey/wrapDomainKey/unwrapDomainKey accept string|Uint8Array; hash-wasm gets bytes; callee wipes only arrays it created; test/secretBytes.test.ts 5/5; keyring+securityVault+migration 74/74)
Next action: finish cp2 for the remaining channels listed above (same pattern: preload converts, handler passes bytes, callee wipes in finally; keep string accepted), then cp3 (SecretPad keypad builds bytes; LockScreen/ProjectProtection/ProtectionDialogs/SecurityDialog/SecurityReauthGate fields cleared; unit test + one lock-screen harness check), then cp4 (lint/test forbidding new `secret: string` in audited modules)
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: sonnet
Id: SEC-secrets-as-bytes
Release: 1.6.11
Lane: A
Overlap-ok: yes
Size: medium
Depends: none
Owns: src/shared (new SecretBytes), src/main/keyring.ts, kdf.ts, security.ts, projects.ts, library/protect.ts, profileRegistry.ts, src/preload/index.ts, renderer LockScreen/SecretPad/ProjectProtection/ProtectionDialogs/SecurityDialog/SecurityReauthGate, tests
Must-not-touch: wrap formats, KDF parameters, wrap/vault file formats
Design: planning/design/NO-PLAINTEXT-ON-DISK.md section 4

Goal: PIN/password/recovery-key values travel as Uint8Array, wiped (.fill(0)) on both sides right after KDF/unwrap; input fields and state cleared.

Checkpoints
1. `SecretBytes` helper + hash-wasm called with bytes (no toString round trip). Done when: Argon2 vectors and existing keyring/kdf tests pass.
2. IPC channels and handlers use bytes. Done when: tests show buffers zeroed after unlock/wrap/change-password/recovery.
3. Renderer: keypad builds bytes directly; fields cleared. Done when: unit test and one harness check of lock screen unlock.
4. Lint/test forbids new `secret: string` in audited modules.

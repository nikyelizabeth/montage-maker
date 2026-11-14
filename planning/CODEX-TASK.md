## STATE (updated 2026-11-14 by Claude)
Last commit: (this commit) SEC-secrets-as-bytes cp1
Done: cp1 (SecretBytes in src/shared/secretBytes.ts; deriveArgon2/deriveScrypt/makeVerifier/checkVerifier/wrapKey/unwrapKey/wrapDomainKey/unwrapDomainKey accept string|Uint8Array; hash-wasm gets bytes; callee wipes only arrays it created; test/secretBytes.test.ts 5/5; keyring+securityVault+migration 74/74)
Next action: cp2 - switch IPC channels/handlers (preload/index.ts, main/index.ts, security.ts, projects.ts, library/protect.ts, profileRegistry.ts) to Uint8Array and wipe received copies after KDF/unwrap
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

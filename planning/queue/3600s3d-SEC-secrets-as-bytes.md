# Task
Status: queued
Model: sonnet
Id: SEC-secrets-as-bytes
Release: 1.6.11
Lane: A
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

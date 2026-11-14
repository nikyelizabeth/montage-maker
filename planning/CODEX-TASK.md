## STATE (updated 2026-11-14 by Claude)
Last commit: see git log (final commit "SEC-secrets-as-bytes-rest cp3-4")
Done (final): cp1, cp2 core, cp3 allow-list test, cp4 SECURITY.md + MAP; full npm test 4823 tests / 4816 pass / 0 fail / 7 skipped; remainder in queue/3600s3db
Earlier detail: cp1 (all main-side IPC channels take Uint8Array secrets, wiped on every path; preload invokeSecret; tests securityVault 29/29, secretBytesChannels 4/4); cp2 part (SecretPad PIN buffer = DigitEntry bytes, password field read once via takeFieldBytes, SecurityReauthGate/SecurityDialog keep the confirmed auth as bytes (fresh copy per call), LockScreen unlock bytes, Browser lock text path via textFromSecret; secretEntry 4/4, a11yKeyboard/securityDialogReauth/browserLock/secretPadShuffle pass; harness ux-security-reauth 11/11)
Next action: none for this task (follow-up planning/queue/3600s3db-SEC-secrets-as-bytes-renderer-fields.md covers the remaining renderer fields).
Failing: none
Files in progress (uncommitted): none of mine (planning/* dirty files pre-existed)

# Task
Status: done
Model: sonnet
Id: SEC-secrets-as-bytes-rest
Release: 1.6.11
Lane: A
Overlap-ok: yes
Size: medium
Depends: none
Owns: src/shared/secretBytes.ts, src/main/keyring.ts, kdf.ts, security.ts, projects.ts, library/protect.ts, profileRegistry.ts, src/main/index.ts (secret IPC handlers only), src/preload/index.ts (secret channels only), renderer LockScreen/SecretPad/ProjectProtection/ProtectionDialogs/SecurityDialog/SecurityReauthGate, tests
Must-not-touch: wrap formats, KDF parameters, wrap/vault file formats
Design: planning/design/NO-PLAINTEXT-ON-DISK.md section 4

Goal: finish SEC-secrets-as-bytes (parent 3600s3d). Done so far (commits 3682b1b38, c64bba96a): `src/shared/secretBytes.ts` (SecretInput, secretFromText/Raw/Digits, nfkcBytes, wipeSecret, withSecretBytes); KDF/wrap/unwrap/verifier accept string|Uint8Array and hash-wasm gets bytes; `security:unlock` (primary + master) sends/receives Uint8Array and wipes in preload and main. Pattern to reuse: preload converts string -> raw UTF-8 bytes for the secret channels and wipes after invoke; handler passes bytes; callee applies `nfkcBytes` and wipes in `finally`; legacy (scrypt, un-normalised) checks use the raw bytes; strings stay accepted.

Checkpoints
1. Remaining IPC channels as bytes: `session:unlock`/`recoverSession` (projects.ts unlockSession), `project:unlockFile/recoverFile/protect/unprotect/changePassword`, `library:protectSetup/Unlock/Recover/ChangePassword/newSeparateFolder`, `profiles:createHidden/makeHidden/makeVisible/deleteHiddenSelf`, `security:setPrimary/setMaster/setDecoy` and the `auth` string of the `security:*` settings calls, `unlockSettings`. Done when: tests (one per module family: projects, library protect, profileRegistry, security setters) show the received Uint8Array is all zero after success AND failure.
2. Renderer: `SecretPad` keypad accumulates digits into a Uint8Array (no string; dots/length from a counter), password fields read once into bytes on submit and clear field + React state immediately; same for ProjectProtection, ProtectionDialogs, SecurityDialog, SecurityReauthGate, LockScreen master/recovery. Done when: a unit test for the pad's byte builder + ONE harness check of a lock-screen PIN unlock (desktop window mode, isolated MONTAGE_USER_DATA).
3. Lint/test (cheap, structure not source hash): a test greps the audited modules and fails on a NEW `secret|pin|password|recoveryKey: string` field/param outside an allow-list of the remaining deliberate text paths (recovery-key text, security questions, display text), allow-list committed with a reason per entry.
4. docs: SECURITY.md one line (strings cannot be wiped, V8 copies remain); MAP check.

Manager decisions: renderer sends RAW UTF-8 (not NFKC) so legacy pre-D10 scrypt vaults still match what was typed; main applies NFKC for every newer wrap. Text stays accepted on every channel (tests/other callers) so nothing breaks.

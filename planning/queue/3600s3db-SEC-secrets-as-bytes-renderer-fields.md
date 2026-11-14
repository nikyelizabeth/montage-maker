# Task
Status: queued
Model: sonnet
Id: SEC-secrets-as-bytes-renderer-fields
Release: 1.6.11
Lane: A
Overlap-ok: yes
Size: medium
Depends: none
Owns: renderer LockScreen (master/recovery/first-run setup), SecurityDialog (LockTab/RecoveryTab new-secret fields), ProjectProtection, ProtectionDialogs, SecretEntry helpers, tests, docs/SECURITY.md (allow-list line)
Must-not-touch: wrap formats, KDF parameters, wrap/vault file formats, main IPC handlers (done in SEC-secrets-as-bytes-rest)
Design: planning/design/NO-PLAINTEXT-ON-DISK.md section 4

Goal: finish the renderer half of SEC-secrets-as-bytes. Done in the parent (SEC-secrets-as-bytes-rest): every secret IPC channel takes `Uint8Array` and is zeroed in preload and main on every path; SecretPad keeps the PIN in a `DigitEntry` byte buffer and reads password fields once via `takeFieldBytes`; the Security re-auth keeps the confirmed secret as bytes (fresh copy per call). Still text in the renderer (the preload already sends them as bytes, so only the renderer copy remains): see the ALLOWED entries marked "follow-up" in `test/secretStringAllowlist.test.ts`.

Checkpoints
1. `ProjectProtection.tsx` (`unlock: (password: string)`, `recover: (recoveryKey, next: string)`) and `ProtectionDialogs.tsx` (protect / change password / unprotect / Library area dialogs): password and new-password fields are uncontrolled, read once with `takeFieldBytes` on submit, and the confirm-match check compares bytes (`secretsEqual`) before sending. Done when: the ALLOWED "follow-up" entries for these two files are deleted, a jsdom test types into each dialog's fields and asserts the call received `Uint8Array` (decoded at call time) and the fields are empty afterwards.
2. `SecurityDialog.tsx` LockTab/RecoveryTab new PIN/password/master fields and the first-run setup in `LockScreen.tsx` (`setPrimary('', mode, secret)`): same pattern; PIN fields use a `DigitEntry`-style byte buffer (digits only), password fields read once. LockScreen backup forms: master password as bytes via `takeFieldBytes`; recovery key and security answers stay text (allow-list reason). Done when: the LockScreen `secret: string | string[]` entry narrows to recovery key/answers only, and the existing securityDialogReauth/a11yKeyboard/browserLock tests plus ONE harness check (`ux-security-reauth.mjs`, hidden window) pass.
3. Docs: SECURITY.md mentions that the renderer no longer keeps typed secrets in React state; regenerate MAP (`npm run docs:map`).

Manager decisions (already made): raw UTF-8 from the renderer, NFKC in main (unchanged); recovery keys and security answers stay text; the Browser lock's `act('unlock', {auth})` stays text (browser.ts is outside this task's Owns) and is listed in the allow-list as such; no behaviour or copy changes on screen.

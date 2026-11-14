# SEC-secrets-as-bytes-renderer-fields

Agent: Claude
Result: done

## What / why
Finishes the renderer half of SEC-secrets-as-bytes. Typed passwords/PINs no longer live in React state: password fields are uncontrolled, read once as raw UTF-8 bytes on submit and cleared, the renderer wipes its bytes after the IPC call. Main/preload (done in the parent) are unchanged. Raw UTF-8 from the renderer, NFKC in main (unchanged).

Touched modules: renderer `components/` only (`useSecretFields.ts` new, `secretEntry.ts` +`secretsEqual`, `ProjectProtection.tsx`, `ProtectionDialogs.tsx`, `SecurityDialog.tsx` LockTab/RecoveryTab, `LockScreen.tsx` MasterForm/ResetScreen/backup submit), tests, `docs/SECURITY.md`, `docs/MAP.md`.

## Design
`useSecretFields(pair?)` keeps only each field's length and whether one confirm pair matches (bytes compared with `secretsEqual`) in state, so buttons enable/disable as before. `take(name)` / `takeMatching(name, confirm)` read once and clear; a mismatch is re-checked on submit and nothing is sent. `bind(name, {digits: 8})` makes a PIN field drop non-digits as typed.

## Commits
- bc975e593 cp1: ProjectProtection + ProtectionDialogs (8 dialogs)
- final commit (cp2 + cp3): SecurityDialog LockTab/RecoveryTab, LockScreen, docs, MAP (sha in CODEX-LOG)

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/protectionDialogsBytes.test.tsx test/secretStringAllowlist.test.ts` -> 9 tests, 9 pass, 0 fail
- `test/securityNewSecretBytes.test.tsx` -> 3 pass, 0 fail (Lock tab PIN digit filter + bytes, mismatch not sent, LockScreen new-secret screen bytes)
- securityDialogReauth / a11yKeyboard / browserLock / secretEntry / allow-list / protectionDialogsBytes together: 42 pass, 0 fail
- `npm run typecheck`: clean. `npm run build`: ok.
- Full `npm test`: tests 4834, pass 4827, fail 0, skipped 7.
- In-app (hidden/desktop mode via hw.ps1): `ux-security-reauth.mjs` passed 11, failed 0.

## Allow-list
Deleted the ProjectProtection `unlock: (password: string)` entry; `recover: (recoveryKey: string, next: Uint8Array)` stays for the recovery key text; LockScreen `secret: string | string[] | Uint8Array` now text only for recovery key and security answers (master is bytes).

## Deviations / decisions
- Behaviour change: after a failed submit the password fields are empty (they were kept before), because the field is cleared when read. Judged safer; listed here for the manager.
- PIN fields in the Security Lock tab and the new-secret screen are masked text inputs filtered to digits in the DOM and read once as bytes (not a `DigitEntry` keypad buffer): the user types on the keyboard there, and the DOM copy is the same exposure as a password field.
- The Browser lock's `act('unlock', {auth})` stays text (browser.ts outside Owns), as decided.
- Remaining text: recovery keys, security answers, the strength-rule transient length check (SECURITY.md limit).

## Not done
Nothing in scope. Manager: delete none.

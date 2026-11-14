# SEC-secrets-as-bytes-rest
Agent: Claude
Result: partial (follow-up planning/queue/3600s3db-SEC-secrets-as-bytes-renderer-fields.md)

## What / why
Finishes the main-side and the core renderer half of "typed secrets as bytes": a PIN/password/master or settings-confirmation secret now crosses IPC as `Uint8Array` on every channel in scope and is zeroed on every path (success or failure), so no string copy is made by our own code for those paths. Raw UTF-8 goes over IPC; main applies NFKC once (legacy pre-D10 scrypt vaults still match what was typed). Text stays accepted on every channel.

## Commits
- cp1 (main + preload): `secretArg/secretArgOrNull/wipingSecrets/secretLength` in `src/shared/secretBytes.ts`; `keyring` create/unlock/verify/changePassword/recover take `SecretInput` (NFKC on bytes, own copies wiped); `projects.ts` (unlockProjectFile, recoverProjectFile, protect/unprotect/changeProjectPassword, unlockSession, recoverSession), `library/protect.ts` (setupShared, unlockArea, recoverArea, changeAreaPassword, createSeparateFolder), `profileRegistry.ts`/`profileManager.ts` (hidden profile create/open/make hidden/visible/delete: username NUL password built as bytes), `security.ts` (`authorize` wipes + NFKC for every settings call; setPrimary/setMaster/setDecoy wipe the new secret), `index.ts` handlers wrapped in `wipingSecrets`, preload `invokeSecret` helper on all secret channels (including profile admin `auth`).
- cp2 (renderer): `secretEntry.ts` (`DigitEntry`, `takeFieldBytes`, `textFromSecret`); `SecretPad` keeps the PIN in a byte buffer (dots/auto-submit from a counter, hidden field never holds digits, password field read once and cleared); `LockScreen`, `SecurityReauthGate` take bytes; `SecurityDialog`/`SecurityExtras` keep the confirmed auth as bytes (fresh copy per call); Browser lock stays text via `textFromSecret`.
- cp3: `test/secretStringAllowlist.test.ts` (structure grep, allow-list with a reason per entry, stale entries fail). cp4: SECURITY.md section "Typed secrets as bytes" (strings cannot be wiped, V8/DOM copies remain), `npm run docs:map`.

## Tests (real output)
- `npm run typecheck`: clean. `npm run build`: ok.
- securityVault 29/29 (incl. 2 new: setPrimary/setMaster/setDecoy/unlockSettings zero every array on success and failure; non-ASCII master from raw bytes NFKC like text). secretBytesChannels 4/4 (secretArg/wipingSecrets, secretLength, hidden-profile registry bytes vs text same slot and zeroed on every path, projects: protect/changePassword/unprotect/unlockFile/recoverFile/unlockSession/recoverSession zeroed on success and failure). keyring + profileRegistry 28/28. secretEntry 4/4. secretStringAllowlist 1/1.
- Updated for bytes (the pad now sends zeroed-after-use arrays and the hidden field holds no digits): a11yKeyboard 16/16, securityDialogReauth 7/7, browserLock pass, secretPadShuffle 2/2.
- In-app (hidden window, isolated data): `planning/app/checks/ux-security-reauth.mjs` 11/11 (real setPrimary, PIN keypad unlock through bytes IPC, re-auth, remove PIN). No screenshots (no visual change).
- Full `npm test`: tests 4823, pass 4816, fail 0, skipped 7.

## Not done (follow-up 3600s3db)
- Renderer fields still text (already sent as bytes by the preload): ProjectProtection, ProtectionDialogs, SecurityDialog LockTab/RecoveryTab new-secret inputs, LockScreen master/first-run setup. Listed as "follow-up" entries in the allow-list.
- `library/protect.ts` has no unit test of its own (importing it pulls the image worker, which does not load under plain node); it uses the same `wipingSecrets` wrapper as the tested projects.ts, and the keyring layer under it is tested.
- Browser lock `auth` (browser.ts, outside Owns) stays text.
- `profiles:*` early returns before `confirmed()` (e.g. no profile manager) leave the main-side copy of `auth` unwiped; the preload still zeroes its own copy.

## Deviations / decisions
Strength rules (`pinProblem`/`passwordProblem`) need text, so a transient decoded string is made when a NEW credential is set (documented in SECURITY.md and `policyText`). Hidden-profile password length counted in UTF-16 units from UTF-8 bytes (`secretLength`) to match the old `string.length` rule. Dirty `planning/` tree on entry (runner files) left uncommitted except CODEX-TASK.md.

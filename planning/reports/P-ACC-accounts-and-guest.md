# Report

Task: P-ACC-accounts-and-guest · Result: done (with the deviations listed below)

## Changes
- `src/shared/accounts.ts` (new): settings type and defaults (both off), strict parsing, patching, which picker cards to draw, what Home "Add account" does per situation.
- `src/main/accountSettings.ts` (new): `account-settings.json` in the registry root (not in `profiles.bin`; format unchanged).
- `src/main/guest.ts` (new): guest folder `<registry root>\guest\<id>`, overwrite-and-remove wipe, crash sweep, detached wipe helper (waits for the guest process to exit).
- `src/main/profileManager.ts`, `src/shared/profileAdmin.ts`: `accountSettings`, `setAccountSettings` (administrators only, new rule `account-settings`), `selfSignup` (non-admin profile, limit applies); `create` shares one `addEntry`.
- `src/main/pickerPage.ts`, `pickerRole.ts`: "+ Add account" / "Create account" card, Guest card, sign-up form, administrator-choice page, new links; guest sweep at picker start; picker never skips its window while either setting is on.
- `src/main/launcher.ts`, `profileContext.ts`: `--mm-guest` role flag, guest user-data path, handoff and open-line `intent: 'add-account'`.
- `src/main/index.ts`, `browser.ts`, `src/preload/index.ts`: guest restrictions (no lock/encryption/master, no manager or profile list, no `profile:set`, Browser in memory), wipe at `shutDown`, `profiles:accountInfo` / `setAccountSettings` / `selfSignup`, `profile:takeIntent`, sign-out info carries `guest`.
- Renderer: `AddAccountDialog.tsx` (new), `HomePage.tsx` (Add account tile; guest Profile dialog), `ProfileManagerDialog.tsx` (`startAdd`, "New accounts and Guest…" form), `SignOutDialog.tsx` (guest warning), `App.tsx` (wiring, no wizard for guests), `styles.css`.
- Docs: plan 13b entry and new 13c "Accounts and guest", SECURITY.md guest threat-model lines, HANDOFF (Completed, Unresolved issues), CHECKLIST.
- Tests: `test/accounts.test.ts` (11 tests).

## Commits
- 4ce1dbd Profiles: add-account entry points, self-signup setting, guest account

## Checks
- `npm run typecheck`: clean.
- New `test/accounts.test.ts`: 11/11. Related files (pickerPage, launcher, profileManager, profileContext): 29/29.
- Full `npm test`: 1108 tests, 1107 pass, 0 fail, 1 skipped. `npm run build`: ok.
- Test coverage of the task list: setting defaults and damaged file; cards shown/hidden per setting; non-admin cannot change settings; guest folder wiped (direct and via the helper process, which also refuses folders not named by the guest id and a bad id); crash sweep keeps live guests and non-id folders; guest path is outside the registry and profile folders, the manager gives it nothing; guest not counted by the limit.

## Agent findings
None consulted.

## Deviations / open questions
1. **Picker approval:** the picker takes no secret, so "+ Add account" with administrators only cannot ask for a PIN there. It lists the listed administrators; the chosen one signs in normally and lands on Add profile, which asks for their PIN or password (existing approval). Question: is that acceptable, or should the picker get a PIN field (reverses the P7 "picker holds no secret" rule)?
2. **Legacy Home button:** it runs the existing "Set up profiles…" flow, but set-up only takes effect after a restart, so Add profile cannot open in the same run. The dialog says to restart, choose the profile and choose Add account again.
3. **Settings location:** `account-settings.json` is plain text in the registry root, so the picker can read it. Editable by anyone with write access to that folder; stated in SECURITY.md.
4. **Sharing into Guest:** not built (sharing has no UI). "Default none" holds.
5. **Closing the whole app as guest with jobs running** cancels them without a warning; only sign-out warns.
6. **Crash sweep** needs the guard pipes, which are off in isolated test runs, so it is unit-tested only and was not run in the app.
7. Wipe is one random-bytes overwrite plus delete; SSD blocks and Windows traces remain (SECURITY.md says so).

## In-app checks
(`start.ps1 -Fresh -Profiles`, shots by eye; first-run wizard done with "Use the defaults")
- Home page "Add account" in legacy mode: pass. `planning/app/shots/p-acc-02-home-legacy.png`. Dialog with the Set up profiles flow: pass (`p-acc-03-add-legacy.png`); set-up ran and reported the safety copy (`p-acc-04-setup-done.png`).
- Picker default (both off): "+ Add account / Asks an administrator", no Guest card: pass (`p-acc-05-picker-default.png`). Administrator route page: pass (`p-acc-06-picker-admin-route.png`). Opening through it landed on Add a profile after the Home page: pass (`p-acc-08-intent-add.png`).
- Home page "Add account" with profiles: pass (`p-acc-07-home-profile.png`).
- Admin toggles both settings on, saved, picker shows "Guest" and "Create account / No PIN needed": pass (`p-acc-09-settings-saved.png`, `p-acc-10-picker-both-on.png`).
- Guest: opens straight into the app (no wizard, no Home page); `profiles.list`, privacy, `profile.set` and setting an app lock all refused; Profile dialog shows only the guest note and Sign out: pass (`p-acc-11-guest-window.png`). Sign-out warning text: pass (`p-acc-12-guest-signout-warning.png`). Guest folder held 65 files (settings written) before sign-out and was gone after "Delete everything and sign out"; picker returned: pass (`p-acc-guestdir.mjs` output).
- Settings loaded back correctly in a new session, both turned off: Guest and Create cards disappear, "+ Add account" stays: pass (`p-acc-13-settings-off.png`, `p-acc-14-picker-both-off.png`).
- Not run in the app: creating an account through the picker's "Create account" form (unit-tested), a real project in the guest session (settings data was used instead), the crash sweep.

## Manual checks needed
- Create an account from the picker form and open it; check that the new profile's wizard prefills the name.
- Closing the guest window with the X (not sign-out) and confirming the folder disappears a moment later (the helper runs after the process exits).
- With an app lock on the administrator: the administrator route from the picker, then the PIN prompt on Add profile.
- Look at the Home page "Add account" tile spacing with a lock and several profiles.

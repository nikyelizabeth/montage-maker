# FIX-home-add-profile-signup-guest

Agent: Claude
Result: done

## What changed (modules: shared/accounts, main/index profiles:* handlers, main/pickerRole, main/pickerPage, preload, renderer HomePage / LoginTiles / LockScreen / AddAccountDialog / ProfileManagerDialog / App)

1. **"+ Add profile" only for administrators.** `showsAddProfile(mode)` (src/shared/accounts.ts) is true only for `manager`, `signup`, `setup`; HomePage uses it, so `refused` and `none` draw nothing. The lock screen never had the button. The picker window shows it only when sign-up is open or an administrator is on the list.
2. **Admin password asked although sign-up was open.** Root cause: `addAccountMode` (src/shared/accounts.ts, old line 41) returned `'manager'` for an administrator *before* looking at `selfSignup`, so the dialog (AddAccountDialog `mode === 'manager'`) opened the password-confirmed Profile Manager. Also App.tsx read `accountInfo` once at mount, so a changed setting never reached Home. Fix: `selfSignup` is checked first (everyone gets the name → Create account form via `profiles:selfSignup`); administrators get an "Add as administrator…" button that opens the Profile Manager (password still required there). `accountInfo` now also returns `isAdmin` and `guestEnabled`; App re-reads it on window focus and on the new `ACCOUNT_SETTINGS_CHANGED` event, which ProfileManagerDialog fires after a successful save.
3. **Guest tile.** `GuestTile` (LoginTiles.tsx; grey G, "Nothing is kept") is drawn after the profile tiles on the lock screen and on Home when `accountInfo.guestEnabled` (setting on, not hidden, not a guest, profile process). New IPC `profiles:guestFromLock` (no args, allowed while locked) modelled on `switchFromLock`: refuses for guests/hidden/setting off and while work runs (checked before anything is closed), then `shutDown('logout')`, `startGuestSession` (pickerRole: `createGuestFolder` + `launchProfile({guest:true})`, existing code unchanged), falls back to the picker if the guest cannot start, then quits.
4. **Old picker window.** `pickerHtml` (src/main/pickerPage.ts) restyled to the Login.png look: inline SVG mark + stacked wordmark, "Choose a profile", tile cards with gradient initials avatars, Guest tile, "+ Add profile", footer (version · encrypted note · theme by media query), centred at any height, tokens copied as values. Security design unchanged: `data:` page, CSP `default-src 'none'; img-src data:; style-src 'unsafe-inline'`, no script, no preload, `parsePickerUrl` untouched. Autofocus and the selected look go to the last-used profile only; Guest is never focused or selected. Why the owner saw Guest "active": not reproducible from the old markup (Guest had no autofocus); most likely the guest card sitting next to the profile cards with the same hover/outline. It is now visually distinct and never the default. *Not verified:* whether a guest session was actually left running on their machine.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/accounts.test.ts`: tests 15, pass 15, fail 0 (new: addAccountMode all combinations incl. admin+signup, showsAddProfile, settings round-trip/event name, guestFromLock source guards, picker page CSP/no script/autofocus/Guest).
- `test/a11yKeyboard.test.tsx` + `test/ui/qaUi.test.ts`: tests 15, pass 15 (fixed a Home test that used the bogus mode 'new'; the raw-control ratchet is respected by using the shared `Button`).
- `npm test` with the dot reporter: one failure (qaUi raw controls: AddAccountDialog, then LoginTiles); both fixed, qaUi re-run 6/6 green. Final full run (dot reporter, 8-way concurrency): 5 failures, all in test/assistant.test.ts and test/assistantChats.test.ts (local HTTP engine tests; nothing I touched). Re-run alone: `test/assistant.test.ts test/assistantChats.test.ts` tests 24, pass 24, fail 0. Treated as load-related flakiness; not quarantined, listed for QA's docs/FLAKY.md review.
- `npm run typecheck`: clean. `npm run build`: built. `npm run docs:map`: regenerated (check was stale).
- In-app (planning/hw.ps1 check planning/app/checks/ux-login-profile-chooser.mjs), all PASS: guest on → Guest tile on Home and on lock screen; guest off → absent; admin + signup on → mode `signup`; non-admin + signup off → mode `refused`, Home present, no "+ Add profile"; non-admin + signup on → "+ Add profile" opens Create account with 0 password fields.
- Not exercised in-app: actually clicking the Guest tile (starts a second Electron process); covered by source-guard test and the review task.

## Shots / fidelity
planning/app/shots/fixtures/login-chooser-guest.png, home-add-signup.png; planning/app/shots/picker-{dark,light}-{900,2000}.png (check: planning/app/checks/picker-shots.mjs); side-by-sides planning/reports/fidelity/picker-vs-login-dark-900.png and picker-vs-login-light-2000.png. Manager sign-off in fidelity/SIGNOFF.md not requested by me.

## Follow-ups
- planning/queue/3451va-REVIEW-guest-from-lock-ipc.md (senior-engineer review of the new IPC).
- Light theme: picker follows the system theme (no profile is open yet); the footer says "Theme: Mirage/Light" accordingly.
- Not committed (were dirty on entry): planning/reports/OVERNIGHT-2026-11-07.md, UX-profile-dialog-shot.md, qa-ui-1.6.8.md, restore-baselines.md, fidelity/SIGNOFF.md and many planning/app/shots PNGs.

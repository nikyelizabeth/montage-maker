Task: T23-home-page-display-name-and-unlock-methods · Result: done

## Changes
- `src/shared/profile.ts` (new): `Profile { displayName, autoOpen }`; name rules (trimmed, white space collapsed, control/zero-width/bidi characters removed, 1–40 characters); initials and avatar colour; routing (`startRoute`, `tileAction`, `needsNamePrompt`); `signInMethods(state)`, the one list of configured methods (hook for D10).
- `src/main/profile.ts` (new): plain `userData/profile.json` `{version:1, profile}`.
- `src/main/index.ts`: IPC `profile:get` (allowed while locked; returns only the name and auto-open) and `profile:set` (refused while locked). The recovery-key file text now says "Sign in a different way > Recovery key".
- `src/main/wipe.ts`: the wipe also removes `profile.json`.
- `src/preload/index.ts`: `api.profile.get/set`.
- `src/renderer/src/components/HomePage.tsx` (new): home page (title, user tile with avatar, "Open automatically next time" when there's no lock), `ProfileAvatar`, `DisplayNameInput`, `NamePrompt` ("What should we call you?"), and `ProfileDialog` (Settings → Profile…).
- `src/renderer/src/components/LockScreen.tsx`: the unlock screen shows avatar, name and the primary method. "Sign in a different way" opens a list of the configured methods, each form with a label, and "Switch user / home" is added. The old Forgot panel is gone. The forms, throttling and reset screen are unchanged.
- `src/renderer/src/App.tsx`: start/lock gate (home / unlock / name / wait). Locking while the app is open goes straight to the unlock screen. The app is inert under the gate; Ctrl+L and F1/Ctrl shortcuts are guarded. The setup/intro prompt waits for the gate to clear. New Settings ▾ → Profile… item.
- `src/renderer/src/components/SetupWizard.tsx`: the first page asks for the name, which is required and saved when you press Next, Use the defaults or Finish later.
- `src/renderer/src/styles.css`: home page, avatar and method-list styles using the existing tokens.
- `src/shared/helpTopics.ts`: new Getting started → Home page section, updated Settings line and Protection point, new keywords.
- `test/profile.test.ts` (new, 8 tests).
- `docs/SECURITY.md`: new item 9 says the display name is stored in plain text.
- `docs/HANDOFF.md`: Completed entry with the release-notes line, Verification log and Unresolved issues.

## Commits
- `85fff98` Home page with display name, and sign in a different way (PIN, password, master password, recovery key)

## Checks
- `npm run typecheck`: clean.
- `npm test`: 454/454 pass (`profile.test.ts` is new; `help.test.ts` passes).
- `npm run build`: OK.

## Agent findings
`qa-engineer`, run once: no blockers.
- Its B1 asked to confirm that every way of closing setup without a name leads to the name prompt. I traced each close path and they all do.
- Accepted: a SECURITY.md note on the plain name, and extra lockout tests for PIN and password vaults.
- Not done: tests for `src/main/profile.ts` file handling, which need Electron (listed under Unresolved issues).

## Deviations / open questions
- **Where the name is stored.** TASK asked for a `profile` object inside the app settings. The settings can be encrypted while the app is locked, and the home page has to show the name before unlock. So the same `profile` object (`displayName`, `autoOpen`) lives in a separate plain `profile.json`. That matches the profiles design, where visible slots hold the name in clear, and `profiles.bin` can take the object over unchanged. Recorded in HANDOFF and SECURITY.md.
- **Upgraded install with an app lock.** The prompt can't come first: asking before unlock would let anyone set the name. The home tile shows "Me" (the profiles design's migration default), and the name is asked right after unlocking, before anything else. Without a lock it is asked before the home page.
- **"PIN, Password" in the method list.** The vault has one primary method, so only the configured one is listed (PIN or Password), plus master password, recovery key and security questions when they are set up.
- **Existing behaviour kept.** Unlocking with the master password also asks for a new PIN or password (`succeed(key, true)`), as recovery and questions do. The help text and labels say so.
- **"Release notes item for T19".** There is no T19 record in the repo, so I read it as this task and added a 1.3.0 release-notes line in HANDOFF's Completed entry. Please confirm.
- "Switch user / home" is only on the unlock screen. Without a lock, the home page shows only at start.

## In-app checks
Built dev app, test instance `%TEMP%\mm-c\data` (settings from earlier tasks, no name):
- 02 upgraded settings: the name prompt shows first, with no intro and no home page. **pass**, `planning/app/shots/t23-02-upgrade-prompt.png`
- 03 name saved, then the home page with the "AR" tile focused and the auto-open box. **pass**, `planning/app/shots/t23-03-home.png`
- 04 the tile opens the app. With a test vault set up (PIN, master password, recovery key), locking while open shows that user's unlock screen directly. **pass**, `planning/app/shots/t23-04-open-and-lock.png`
- 05 Switch user / home → home page (locked, no auto-open box) → tile → PIN. A wrong PIN gets "Wrong PIN." and the right one unlocks. **pass**, `planning/app/shots/t23-05-home-unlock-pin.png`
- 06 Ctrl+L → Sign in a different way lists exactly PIN, Master password, Recovery key. **pass**, `planning/app/shots/t23-06-other-way-list.png`
- 07 Master password: labelled field, a wrong one is refused, the right one unlocks and goes to the new-PIN screen. **pass**, `planning/app/shots/t23-07-master.png`
- 08 Recovery key: unlocks, then the new-PIN screen. **pass**, `planning/app/shots/t23-08-recovery.png`
- 09 Password vault: labelled password field, the list shows Password / Master password / Recovery key, and the password unlocks. **pass**, `planning/app/shots/t23-09-password.png`
- 10 Restart with a lock: the home page shows first. **pass**, `planning/app/shots/t23-10-locked-start.png`
- 11–12 Lock removed and auto-open turned on; after a restart the app opens straight away. **pass**, `planning/app/shots/t23-12-auto-open.png`
- 01 fresh install (setup asks the name): **not run.** Starting the instance with a different, empty `MM_DATA` folder was not permitted in this unattended run. The script is ready: `planning/app/checks/t23-01-fresh-setup.js`.
- The test data is back to no lock, with auto-open on so later checks start in the app.

## Manual checks needed
- Fresh install with empty data: setup's first page asks the name; Next with it empty is refused; Escape or Finish later without a name brings up the name prompt.
- Lockout (retry limit set to "master"): PIN and questions disappear and only master password and recovery key are offered.
- Security questions configured: they appear in "Sign in a different way" and still work.
- Lock with a dialog open, then unlock.
- Wipe, then restart: the new-install flow comes back and asks the name again.
- Look and feel of the home page and unlock screen at other interface scales; keyboard-only use (Tab to the tile, Enter).

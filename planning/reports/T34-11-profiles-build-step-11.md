Task: T34-11-profiles-build-step-11 (plan task 11 = P10, visibility and privacy options) · Result: done (with the limits listed under "Deviations" and "Manual checks needed")

## Changes
- `src/shared/privacy.ts` (new): listing rule `listedNow`, the five privacy options, hidden = all on and locked, `changePrivacy`, `securityRefusal`, `canBecomeHidden`, `ProfilePrivacyInfo`.
- `src/main/profilePrivacy.ts` (new): `privacy.json` in the profile's own folder; `dataPathsOk`.
- `src/main/usernameSignIn.ts` (new): picker username sign-in (always one key derivation, one failure text).
- `src/main/profileManager.ts`: `setVisibility`, `createHidden`, `makeHidden`, `makeVisible`, `deleteHiddenSelf`.
- `src/main/profileRegistry.ts`, `src/shared/profiles.ts`: visibility `unlisted`, `findVisibleByUsername`; fix: converting a visible profile that has the same username to hidden was refused as a duplicate of itself.
- `src/main/pickerPage.ts`, `src/main/pickerRole.ts`: only listed profiles drawn, "Sign in with a username" form, no auto-skip when someone is off the list.
- `src/main/background.ts`: `setPrivacyMode` (hidden: no tray, no notifications; "no names": neutral notices).
- `src/main/index.ts`, `src/preload/index.ts`: IPC `profiles:privacyGet/privacySet/setVisibility/createHidden/makeHidden/makeVisible/deleteHiddenSelf`; PIN / no-lock / un-encrypt refused while the matching option is on; hidden Manager list is empty.
- `src/renderer/src/components/ProfileManagerDialog.tsx`: "Visibility and privacy…", add hidden, hide, show again, delete hidden.
- `test/profilePrivacy.test.ts` (new, 8 tests); plan section 13b (P10), HANDOFF (Completed + Verification log), CHECKLIST.
- `planning/app/checks/t34-11-picker.mjs` (new, gitignored): real picker check.

## Commits
- `ad8335d` Profiles: plan task 11: visibility and privacy options (P10)

## Checks
- `npm run typecheck`: clean.
- `test/profilePrivacy.test.ts` 8/8; with `profileRegistry`, `profileManager`, `pickerPage`, `launcher` 43/43 pass.
- Full `npm test` not run (not a stage end). `npm run build` ran once for the in-app check: OK.

## Agent findings
None consulted (not requested by the task).

## Deviations / open questions
- Hidden profiles live at `<registry root>\<id>`, so the child finds its folder without the registry and no location or key crosses the handoff. A chosen location (removable drive) is not offered for hidden profiles. This closes the P5 note.
- "Shown for a while" is only a listing rule: after the days pass the profile is reached by its username. No automatic conversion to a hidden slot, because the picker has no password at that moment (replaces plan 3.5 wording). A profile without a username stays listed.
- Profile 1 (original folder) can only be hidden from the list (`unlisted`), never truly hidden.
- "No Windows recents" and "outputs out of name folders" are records plus a refusal check (nothing is moved): profile mode already has no jump lists or recent entries.
- Passwords typed in the picker form are in a `mm-user://` URL string in that window's memory only.

## In-app checks
Real built app, isolated `%TEMP%\mm-p11`, `node planning/app/checks/t34-11-picker.mjs`: all pass.
- Picker lists only the visible profile; the unlisted and the hidden one are absent: pass. `planning/app/shots/t34-11-picker-list.png` (looked at by eye).
- Username form opens and works through will-navigate: pass. `planning/app/shots/t34-11-picker-form.png`.
- Wrong password gives the single message and starts nothing: pass. `planning/app/shots/t34-11-picker-wrong.png` (looked at by eye).
- Right hidden credentials start a process whose command line has only the folder id and handoff name, window title "Montage Maker Dev": pass.
- Unlisted visible profile reached by username alone: pass.

## Manual checks needed
- The new Manager pages (Visibility and privacy, hide, add hidden, show again, delete hidden) were checked by typecheck only, not clicked through in the app.
- A hidden profile's missing tray/notifications at run time and the privacy options against the real Security dialogs.
- By-eye look at the hidden profile's own window after sign-in.

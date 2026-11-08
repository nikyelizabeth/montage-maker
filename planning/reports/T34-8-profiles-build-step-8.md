Task: T34-8-profiles-build-step-8 (plan task 8 = P7, picker UI and sign-out) · Result: partial

Changes:
- `src/shared/signOut.ts` (new): sign-out policy (none / unprotected / protected x keep / pause; protected "keep" needs the acknowledged warning, else it falls back to pause).
- `src/main/pickerPage.ts` (new): script-free picker page (CSP `default-src 'none'`), avatar sniffing, `mm-pick://<n>` / `mm-auto://on` parsing.
- `src/main/pickerRole.ts`: native list replaced by a sandboxed picker window; "open automatically" writes `picker.json`.
- `src/main/index.ts`: `profile:signOutInfo` / `profile:signOut`, `beginLinger` / `endLinger`, `window-all-closed` ignored for the picker and a lingering process, reattach locks first then creates the window, neutral estimate note "Another profile is exporting right now…".
- `src/preload/index.ts`, `App.tsx`, `HomePage.tsx` (Profile dialog "Sign out…", profile role only, unsaved-changes prompt first), `SignOutDialog.tsx` (new).
- `test/signOut.test.ts`, `test/pickerPage.test.ts` (new); plan 13b, HANDOFF, CHECKLIST updated.

Commits: d3f5790 Profiles: plan task 8: picker UI and sign-out (P7)

Checks: `npm run typecheck` clean. `signOut` 2/2, `pickerPage` 3/3, `launcher` 14/14 (19 pass, 0 fail). Not a stage end, so no full `npm test` or `npm run build`.

Deviations / open questions:
- The picker has no PIN/password field: the profile's own process shows its lock screen (keeps "the child decides").
- Returning to a kept-running process locks first (when a lock is set), so protected work kept running is paused at that moment.
- Not built: tray entry for a lingering process, sign-out from the lock screen, a sign-out entry outside the Profile dialog, hidden profiles in the picker (P10). Listed in plan 13b.

In-app checks: none. No registry fixture or profile process was driven, so the picker window, Sign out dialog, lingering and reattach are untested in the real app.

Manual checks needed: with profiles set up (Profile dialog > Set up profiles, restart): the picker window looks right and opens a profile; Sign out with nothing running; Sign out with an export running (keep, then pick the same profile again: lock screen first); the protected-work warning; the "Another profile is exporting" estimate note with two profiles.

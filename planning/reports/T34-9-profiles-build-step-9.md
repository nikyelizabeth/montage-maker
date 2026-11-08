Task: T34-9-profiles-build-step-9 (plan task 9 = P8, Profile Manager) · Result: done

## Changes
- `src/shared/profileAdmin.ts` (new): admin rules table, admin-lock rule, confirmation text, removal summary, shared row/result types.
- `src/shared/entitlements.ts` (new): `profileLimit()` (Infinity), `canCreateProfile`.
- `src/main/profileManager.ts` (new): create, rename, avatar, username, grant/revoke, remove other, delete self, queued folder sweep.
- `src/main/index.ts`: `profiles:*` IPC (profile role only; approvals check the actor's own PIN/password), pending-delete sweep at start.
- `src/preload/index.ts`: `window.api.profiles`.
- `src/renderer/src/components/ProfileManagerDialog.tsx` (new) and `HomePage.tsx`: "Manage profiles…" button in the Profile dialog.
- `test/profileManager.test.ts` (new, 6 tests).
- Docs: plan 13b (P8 entry), HANDOFF (Completed + Verification log), CHECKLIST.

## Commits
- 472e581 Profiles: plan task 9: Profile Manager (P8)

## Checks
- `npm run typecheck`: clean.
- `test/profileManager.test.ts`: 6/6 pass.
- Full `npm test` and `npm run build`: not run (not a stage end).

## Agent findings
None consulted.

## Deviations / open questions
- Approval on the spot in the picker is not built. The picker takes no secret (P7 decision), so approval happens only in the admin's own profile.
- Only folders named by their random id are deleted from disk. Profile 1's adopted folder is removed from the list but its data stays; the dialog says so.
- Delete self is queued: marker `.mm-deleted` plus `pending-delete.json`. The next start deletes the folder if no process of that profile is live.
- Add, grant, revoke and remove are refused when the admin has no PIN/password.
- Not done: admin setting for the process cap and two heavy jobs, and name-labelled Documents/Videos folders (P10).

## In-app checks
None. The dialog was checked by typecheck only.

## Manual checks needed
- With profiles set up in an isolated family (`MM_PROFILES_ROOT`): open Profile > Manage profiles… and add a profile. It needs a PIN set first.
- Rename, make admin and revoke admin.
- Remove another profile (type its name) and delete your own profile.
- Check the dialog layout.

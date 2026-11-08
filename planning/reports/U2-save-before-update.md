Task: U2-save-before-update · Result: done (partial on in-app coverage, see below)

Full report: see commit cdf468a "Updates: save before updating, install options and safety blockers".

## Summary
- Implemented spec §4 (save dialog, Save Project & Update with save -> read-back verify -> blocker recheck -> restart; Update Without Saving behind a second confirmation), §5 (automatic save preference now acted on), §6 (Restart & Install Now / Install When I Close Montage Maker / Later; blockers: jobs, Library, unsaved, other profile unsaved/jobs).
- Files: shared/updates.ts, main/updateCheck.ts, main/runRegistry.ts, main/index.ts, main/updates.ts (local test feed), preload, decoy, App.tsx, InstallUpdateFlow.tsx (new), UpdateNotice.tsx, UpdatesDialog.tsx; test/updateInstall.test.ts (new), test/runRegistry.test.ts; HANDOFF, CHECKLIST, 95-prep-1.6.0.md.
- Checks: typecheck clean; npm test twice 1279 tests / 1278 pass / 0 fail / 1 skipped; npm run build ok.
- In-app (local feed, isolated data): download + sha512 verify, save dialog and focus, second confirmation, Esc cancel, Save Project & Update wrote the file then quit for install. Screenshots planning/app/shots/U2-12..U2-14.
- Open: Install When I Close does not recheck jobs itself; Save As (native dialog), blocked-by-job dialog, two-profile run and installed-build update remain manual.

Task: U3-data-first-run-security · Result: done (two items could not be run directly, see Deviations)

Changes (spec sections 7, 8, 10, 11):
- `src/main/dataMigration.ts` (new, §7): `data-version.json` + `DATA_VERSION` 1, empty `DATA_MIGRATIONS`; backup to `update-backup-v<a>-to-v<b>-<date>` before an incompatible step, run, verify, restore on failure with a recovery message naming the backup folder; data from a newer build left untouched. Wired in `src/main/index.ts` after `runRegistry.join()` (failure dialog; "newer" shows a message and exits).
- `src/shared/updates.ts`, `src/main/updateCheck.ts`, `src/main/updates.ts` (§8, §10): `whatsNewPlan`, `checker.whatsNew()`, `seenVersion` / `pendingNotes` prefs (notes saved at download), `isLocalTestFeed` (http only for 127.0.0.1 and only unpackaged).
- `src/preload/index.ts`, `src/main/index.ts` (`updates:whatsNew`), `UpdateNotice.tsx`, `App.tsx` (§10): What's New dialog once per newly installed version, fetched only while unlocked, never unlocks anything; setting "Show What's New after updating" respected.
- `scripts/check-no-tokens.mjs` (new, §8): fails on GitHub token formats or a `token:` line in update configs; `package.json` script `check:tokens`.
- `scripts/dist.mjs` (§8): runs the token check before and after packaging; signing hooks (`--sign` needs `CSC_LINK`, `CSC_KEY_PASSWORD`, `MM_PUBLISHER_NAME`, sets `win.signtoolOptions.publisherName`); without `--sign` all `CSC_*` are stripped. Disabled until a certificate exists.
- `docs/UPDATES-DATA-AND-SECURITY.md` (new): where each data kind lives (§7 table), installer settings, Stable/Dev separation, migration hook, security, signing steps, What's New. `docs/spec/2026-11-03-public-1.0-transition.md` (new, §11): plan only (new identity + one-time migration build, why no downgrade, exact steps).
- `test/updateDataSafety.test.ts` (new, 13 tests), HANDOFF, CHECKLIST, release-notes lines in `planning/queue/95-prep-1.6.0.md` (gitignored, not committed).
- UI/doc wording already says a checksum does not prove the publisher (`UpdatesDialog.tsx`); repeated in the new doc.

Commits: 5206470 Updates: data safety, What's New, security checks, 1.0 transition plan

Checks:
- `npm run typecheck`: clean.
- Focused: `updateDataSafety`, `updates`, `updateInstall` tests: 49 pass.
- Full `npm test` twice: 1292 tests, 1291 pass, 0 fail, 1 skipped, both runs (no flakiness seen).
- `npm run build`: OK.

Deviations / open questions:
- `npm run check:tokens` and `node scripts/check-no-tokens.mjs out package.json` were refused by the unattended permission mode, so the script was not run on the built `out/`. It is covered by the test, which scans a planted token and also `src`, `scripts`, `package.json` (clean). `dist.mjs` runs it on `out/` and the unpacked app at the next real `dist`; not exercised here (no `dist` run).
- No real data migration exists yet (the hook ships empty at version 1), so it is tested with fake migrations only.
- Existing users' first run after this feature, and fresh installs, show no What's New (nothing to compare with); documented.
- Signing is untested (no certificate). `win.signtoolOptions.publisherName` was checked against electron-builder's typings only.
- The 1.0 plan recommends a new app id/repo plus a one-time migration build; the choice is the owner's.

In-app checks:
- What's New shows once for a newer installed version, with its saved notes (seeded `updates.json`: seen 1.4.0, notes for 1.5.0): PASS by DOM (`planning/app/checks/u3-00-whatsnew.js`: dialog present with correct title, notes and the "protected content stays locked" line). A fresh install first run recorded `seenVersion` silently and showed nothing: PASS. After Continue the version was recorded as seen (`updates.json` read back).
- Screenshots `planning/app/shots/U3-whatsnew.png`, `U3-whatsnew-clear.png`, `U3-whatsnew-top.png`: looked at by eye, but in this fresh test folder the first-run setup and "What should we call you?" prompts cover the What's New dialog, so it is NOT visible in any of them. This overlap only happens in a never-set-up folder, but the dialog's own look was not seen by eye.

Manual checks needed:
- See the What's New dialog by eye after a real update (or with a set-up data folder and `updates.json` containing an older `seenVersion`).
- Run `npm run dist` once to confirm the token check and unsigned packaging work end to end; installed-build update test with an isolated data folder (spec §12) is still open.

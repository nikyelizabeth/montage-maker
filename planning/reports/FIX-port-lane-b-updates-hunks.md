# FIX-port-lane-b-updates-hunks
Agent: Claude
Result: done

## What / why
Lane B's batch conflicted with develop only in `src/main/updates.ts` and `src/renderer/src/components/UpdatesDialog.tsx`. I ported lane B's hunks (3482b/3482c: Development/Stable feeds, live feed refresh, installPrevious, previous-builds list, renderer store) onto develop's versions and kept develop's PQ5 changes.

## Changes
- `src/main/updates.ts`: lane B's code verbatim (`applyUpdaterFeed`, `fetchGitHubPreviousBuilds`, `invokeInstallPrevious`, `attachLiveFeed`, `ensureUpdater`/`syncFeed`, `resolveBuildSha`, CJS default import of electron-updater). Adaptations to keep develop's PQ5: imports `installKind`, `updateNoticeOnly`; `noticeOnly: app.isPackaged && updateNoticeOnly(installKind(...))` kept in `createUpdateChecker` options.
- `src/renderer/src/components/UpdatesDialog.tsx`: lane B's store-based calls (`useUpdatesView`, `downloadUpdate`, `cancelUpdateDownload`, `installWhenClosed`, `checkUpdates`, `setUpdateSettings`, `openReleasesPage`). Adaptations: develop's `noticeOnly` "Open download page" button kept (`v.noticeOnly ? openReleasesPage() : downloadUpdate()`); the local `openReleasesPage` helper removed in favour of the store's.
- `src/renderer/src/store/updates.ts`: lane-b-only new file, copied unchanged (the dialog depends on it; it merges cleanly from lane-b).
- `test/updates.test.ts`: lane B's added tests ported (live feed, attachLiveFeed, invokeInstallPrevious, fetchGitHubPreviousBuilds, renderer model).
- `scripts/ui-layers-allowlist.json`: removed the now-stale `UpdatesDialog.tsx` (8 × window.api) entry; shrink-only, required by the ratchet test.

## Deviations (not ported, merge from lane-b)
- Lane B's test "IPC wiring: main handler, preload API, decoy default-deny" asserts on `src/main/index.ts` / `src/preload/index.ts` (`updates:installPrevious`), outside this task's Owns. Not ported; it will pass after the merge. The ported store treats `installPrevious` as optional on the preload, so develop works until then.
- Lane B's renderer-model assertions on `LabsSettingsSection` / `UpdateSettingsSection` not ported (those components come from lane-b). Store and dialog assertions kept.
- Update-verification logic untouched: sha512 check by electron-updater, `allowDowngrade` armed only for Development feed + explicit installPrevious, Stable private never gets dev builds (covered by `applyUpdaterFeed` test).

## Verification (real output)
- `npm run typecheck`: clean (tsc --noEmit, no errors).
- `node --import ./test/ts-hooks.mjs --test test/updates.test.ts`: tests 32, pass 32, fail 0.
- Full suite (dot reporter): first run 1 failure, `architectureScaffolding` "repository UI layer allowlist is current" (stale UpdatesDialog entry). After removing it: `test/architectureScaffolding.test.ts` 6/6 pass. Remaining full-suite tests showed no other failures. I did not re-run the whole suite after the allowlist edit.

## Follow-ups
- Once the runner merges lane-b, remove `src/main/updates.ts` and `UpdatesDialog.tsx` from planning/merge-b/TAKE-DEVELOP handling as the task describes (runner-owned).
- Not a code change: the working tree had many unrelated dirty planning/ files on entry; none were committed.

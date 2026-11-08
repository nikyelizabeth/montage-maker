Task: T34-2-profiles-build-step-2 (plan P1) · Result: done

Changes:
- `src/main/profileContext.ts` (new, no Electron imports): role parsing (`--mm-picker`, `--mm-profile=<16 hex>`, bad ids ignored), path table (`userDataFor`, `registryRoot`, picker-data), `workFolderName`, `lockEnabled` (`MM_ENABLE_LOCK=1` enables the lock in isolated dirs), `guardPipeName`, `sweepDeadProfileWork` (removes only other profiles' work folders whose owner is dead).
- `src/main/index.ts`: role parsed before `setPath`; lock via `lockEnabled()`.
- `src/main/work.ts`: `workRoot()` per role (legacy name unchanged).
- `src/main/ffmpeg.ts`: filter-graph temp folder per role (legacy path unchanged).
- `test/profileContext.test.ts` (new, 5 tests).
- Docs: plan section 1a (audit evidence), HANDOFF verification log, CHECKLIST E0.

Commits: 4552454 Profiles: plan task 2: foundations (role context, per-role work folders)

Checks: `npm run typecheck` clean. `test/profileContext.test.ts` 5/5. Full `npm test`/build not run (not a stage-end task).

Agent findings: none consulted.

Deviations / open questions:
- Cleanup of other profiles' leftovers (`sweepDeadProfileWork`) and the guard pipe are defined and tested but not wired at start-up. Nothing binds owner pipes until P3, so wiring it earlier could delete a live profile's folder.
- Profile/picker roles currently resolve userData to the default registry-root folder. Moved locations come with the registry (P2/P8).
- The audit's "other rows" (Library root, outputs, recents, tray, AUMID, updater prefs) are unchanged, as they belong to later tasks.

In-app checks: none (no visible change; legacy role is the default path).

Manual checks needed: none.

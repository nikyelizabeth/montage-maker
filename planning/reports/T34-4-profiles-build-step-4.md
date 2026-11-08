Task: T34-4-profiles-build-step-4 (plan P3, updater and cross-process guards) · Result: done

Changes:
- `src/main/runRegistry.ts` (new): run registry (pipe per process, `.run` files holding nothing, state query `{role, jobsRunning}`, dead entries pruned), close-all through each pipe, process-cap rule, install-on-quit rule, updater-owner pipe, heavy-job token (1 or 2 slots), scope helper for isolated folders.
- `src/main/updateCheck.ts`: optional deps `others / closeOthers / acquireOwner`; checks and downloads only by the owner; `syncQuitInstall`; `install(unsaved, confirmOthers)` refuses while another process runs jobs, asks for confirmation, closes the others, then installs.
- `src/main/updates.ts`, `src/shared/updates.ts`: pass-through of the new deps; `InstallResult.others` (counts only).
- `src/main/jobs.ts`: `setJobGate`; a job takes the machine-wide token before running, releases it in `finally`, stays queued (retry 3 s) when another process has it.
- `src/main/index.ts`: data-folder guard pipe at start-up (when the lock is enabled), dead-profile work sweep wired, registry join, 5 s sync of install-on-quit, sync before quit, `updates:install` accepts the confirmation flag.
- `test/runRegistry.test.ts` (new, 13), docs: HANDOFF (Completed + Verification log), CHECKLIST, plan section 13b.

Commits: 17e6933 Profiles: plan task 4: updater and cross-process guards (P3)

Checks: `npm run typecheck` clean. `test/runRegistry.test.ts` 13/13; `updates`, `profileContext`, `ipcLock` tests 24/24. Full `npm test` and `npm run build` not run (not a stage end; P4 is).

Agent findings: none consulted (not triggered by the task).

Deviations / open questions:
- The "fake processes" are several registries in one test process, each with its own pipe; the real two-process case (both real Electron instances) is P4's in-app check.
- The restart confirmation UI and the "another profile is exporting" note are not built (P7); the admin settings for the process cap and two heavy jobs are P8. `canStartProfile` exists for the launcher (P5) but nothing calls it yet.
- The data-folder guard makes a second legacy process on the same folder exit even if Electron's lock were bypassed; only when the lock is enabled (not under `MONTAGE_USER_DATA` unless `MM_ENABLE_LOCK=1`).
- Not covered by a test: the `index.ts` wiring itself (no Electron in unit tests).

In-app checks: none (no visible feature; the lock/sweep wiring is checked in P4).

Manual checks needed: none.

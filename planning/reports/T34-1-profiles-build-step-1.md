Task: T34-1-profiles-build-step-1 (plan task P0 spike)
Result: done

Changes:
- `src/main/ipcLock.ts` (new): pipe-based lock/liveness prototype (`tryAcquire`, `ask`, `isAlive`, `randomPipeName`).
- `test/ipcLock.test.ts`, `test/fixtures/ipcLockChild.mjs` (new): 3 tests incl. two-process race and owner kill.
- `docs/spec/2026-11-02-profiles-plan.md`: new section 13a with measured numbers for (a)-(d).
- `docs/HANDOFF.md` (Completed + Verification log), `docs/CHECKLIST.md` (E0 line).
- `planning/app/checks/p0-main.js`, `p0-drive.mjs`: spike scripts (planning/ is gitignored, so not committed).

Commits: 42fc6c5 Profiles: plan task 1: P0 spike

Checks: `npm run typecheck` clean; `test/ipcLock.test.ts` 3/3 pass. Full test/build not run (not a stage-end task).

Measured (details in plan 13a):
- (a) Piped stdin into electron.exe child delivers nothing. Child-created random-name pipe works (about 62 ms round trip). Node can't set a pipe DACL; the SDDL could not be read (error 87).
- (b) Two-process race gives exactly one winner; hard-killed owner frees the name.
- (c) Electron's lock refused every spelling tried (same, upper-case, 8.3, junction, trailing slash, dot segment). No bypass. 8.3, junction and trailing-slash cases only refuse after about 5 s.
- (d) additionalData arrives for the fast cases only, not for the 5 s cases. Anything that must arrive goes over the ipcLock pipe.

Deviations / open questions:
- First two driver runs gave misleading results (mis-quoted 8.3 path; owner hold too short, so later variants "won"). Fixed both and reran; the numbers above are from the clean run.
- Repo `electron.exe` used, not a packaged exe. Custom DACL not tested.
- Spike scripts live in the gitignored `planning/` folder, as TASK.md directed.

In-app checks: none (no UI).
Manual checks needed: none.

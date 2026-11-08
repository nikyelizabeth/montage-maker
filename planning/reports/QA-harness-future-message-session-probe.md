# QA-harness-future-message-session-probe report

Agent: Claude
Result: partial (diagnosis done; probe timeout not reproduced; new privacy finding split to follow-up)
Date: 2026-11-06 (PT)

## What was checked
- Source audit (earlier pass): App autosave `setSession` is a 1 s debounce on revision/ready/unlock (`src/renderer/src/App.tsx` ~L523-532); `session:set` is in `src/main/index.ts` ~L1172; `getSession` returns a `LockedSession` shape without `filePath` while locked.
- Serial reproduction, twice, under the hardware lock:
  `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-midi-controllers.mjs`
  - Run 1 (fresh-20261107061658): `28/29 passed`
  - Run 2 (fresh-20261107061920): `28/29 passed`
  - In both runs the music-open session probe passed: the future-message fixture, known-file reopen (`getSession().filePath`), actual save/reopen, protected seal, password reopen, project lock and unlock all PASS.
  - The only failure in both runs: `FAIL protected profile payloads contain no controller metadata marker {"regularFiles":88,...}`.
- A third run was started by mistake (1 s wrapper timeout moved it to background); it was stopped with TaskStop before any second copy ran. The reported runs above are the two clean ones.

## Root cause of the scan failure (proven by file contents)
- `Grep` for `private-controller-ui-marker` under `%TEMP%\mm-h1` finds the marker in plaintext rolling backups:
  - `fresh-20261107061658\backups\rolling\2026-11-07T06-17-24-922Z_e80cb080f434.json`
  - `fresh-20261107061658\backups\rolling\2026-11-07T06-17-39-217Z_afc52de297cc.json`
  - `fresh-20261107061920\backups\rolling\2026-11-07T06-19-46-993Z_dcce4670f6d6.json`
  - `fresh-20261107061920\backups\rolling\2026-11-07T06-20-01-338Z_e58228c28320.json`
- These files are plain project JSON (no protected-envelope `format`/`record`), so they are copies of the project before it became protected. `rollingBackupProject` (`src/main/storage.ts` ~L126) copies the current bytes before each save and only seals them when encryption is already on. `protectProject` (`src/main/projects.ts` ~L145) does not create a rolling backup, so the plaintext copies from earlier plain saves survive protection.
- Exact protect step not traced line by line; the cause is inferred from code path plus file contents.
- Not a helper-only problem: it is a real at-rest exposure of a project's pre-protection content in the profile. The scan correctly fails. The check was not changed.

## D5 probe timeout
- Not reproduced in 2 serial runs (the music-open `getSession().filePath` probe passed both times). Root cause remains unestablished, as recorded in docs/FLAKY.md. No helper change was made, because nothing proved the helper wrong.
- Possible gap still open: `getSession` returns `{lockedProject}` (no `filePath`) while the project is locked, and autosave is skipped while `projectLockRef` is set (`App.tsx` ~L528). A timeout is consistent with a locked window, but not proven.

## Changes in this task
- `planning/queue/3424z-QA-rolling-backup-plaintext-after-protect.md` (new): sonnet fix task for the plaintext rolling-backup leak; depends on this diagnosis; keeps the protected scan and release gate closed until fixed.
- No source, test or harness code changed.

## Tests
- No code changed, so no typecheck/unit test run was required for this checkpoint. Harness output: see the two `28/29 passed` runs above.

## Follow-ups
1. 3424z: fix rolling plaintext copies after protect (sonnet, design review first). Release gate for 1.6.7 stays closed until it passes 29/29.
2. D5 probe timeout: keep open. Capture `getSession()` and `projectLockRef` state on the next timeout.

## Deviations
- Task said "fix bounded helper expectation if proven helper-only". The evidence points to the product (plaintext backups), not the helper, so no helper change was made.

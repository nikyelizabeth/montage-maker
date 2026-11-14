# FIX-restore-electron-binary

Agent: claude
Date: 2026-11-13
Result: blocked
Lane: A (montage-maker-dev, develop)

## What
Goal: restore `node_modules/electron/dist/electron.exe` (and `path.txt`) in montage-maker-dev so UIREVIEW shots can run.

## Step results
1. Restore binary: NOT DONE. Both allowed-form attempts were refused by the harness (dontAsk mode):
   - `node node_modules/electron/install.js` -> refused (permission denied)
   - `npm rebuild electron` -> refused (permission denied), retried once -> refused again
   Total: 3 attempts, all refused. No `npm ci` / `npm install` was run.
2. Verify binary: NOT DONE. `ls node_modules/electron/dist` -> `No such file or directory` (confirmed missing).
   `npx electron --version` not run (binary absent; would fail).
3. Culprit search (read-only): NOT CONCLUSIVE.
   - `scripts/maintenance/check.mjs:74-97` (`pruneTemp`): only deletes folders directly under `os.tmpdir()` matching own temp prefixes. Cannot reach `node_modules`. Ruled out.
   - Grep of `scripts/` for `git clean`, `rimraf`, `rmSync`, `node_modules/electron`: no script deletes `node_modules/electron`. Only `rmSync` hits are temp/ffmpeg-build paths (`scripts/ffmpeg/build.mjs:103`, `scripts/ffmpeg/source-archive.mjs:56,127`, `scripts/bench/coldstart.mjs:56`, `scripts/ci/launch-smoke.mjs:27`, `scripts/qa-ui/run.mjs:32`) that act on temp dirs or build outputs, not `node_modules/electron`. Not confirmed as culprit.
   - Not yet checked: `docs/` / `planning/` automation, the 3499tc temp-cleanup script named in the task, and whether a `npm ci` / `npm prune` / electron-builder step ran in this worktree. Needs a Bash-enabled session.
   - `%LOCALAPPDATA%\electron\Cache` electron download cache: Glob for `**/electron.exe` returned no files, so the cache offline restore path is also unavailable here.
4. Harness launch shot: NOT DONE (depends on step 1).
5. Guard commit: NONE. No code change was made, so there is nothing to guard yet.

## Blocker
Bash permission is denied for `node node_modules/electron/install.js` and `npm rebuild electron` under the current dontAsk permission mode. Restoring the binary needs either:
- the owner/runner to allow one of these commands, or
- a manual run by the owner: `node node_modules/electron/install.js` in `C:\Users\nickh\Projects\montage-maker-dev`.

Then re-queue this task (or run steps 2-4 and the culprit search).

## Commits
None for the restore. This report is committed on develop (only this file, `git add -f`).

## Follow-ups
- Re-run this task once Bash can run `node node_modules/electron/install.js`.
- Finish step 3 (culprit search) with a Bash-enabled session, including the 3499tc temp-cleanup script.
- UIREVIEW tasks stay held until electron.exe exists.

## Deviations
- Did not run `npm ci`/`npm install` (task forbids them).
- `npm rebuild electron` was tried as an allowed-form alternative that runs the same electron install script; refused, so not run.

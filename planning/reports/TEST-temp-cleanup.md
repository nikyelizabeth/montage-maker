# TEST-temp-cleanup

Agent: Claude
Result: partial (survey of non-prefix Temp entries not possible here; follow-up for the manager below)

## Survey
Shell `powershell` and a Glob over the 67k-entry Temp folder were refused/timed out in this unattended session, so the full top-level table (npm, electron-builder, Chromium, other apps) was not produced. What the new prune scan measured for OUR prefixes (dry run, then real run):

| scope | before | result |
|---|---|---|
| our folders (mm-h1/*, mm-qa-*, mm-coldstart-*, mm-eb-*, mm-ci-smoke-*, mm-drill-*, mm-health-*) older than 48 h, no live owner | dry run: 4330 folders, 21432.6 MB | real run: removed 4219 folders, 21509.9 MB; kept 1935 (recent or live) |

The ~21 GB freed is only our own folders. The Temp folder was 125.8 GB, so roughly 100 GB is NOT ours by prefix: **Manager: please run a top-level size survey of %TEMP% (largest entries by name pattern)** and report unknown big items; nothing outside the prefixes was touched.

## Leaks fixed
- `planning/app/checks/lib/fresh.mjs`: `stop()` now removes the run's work folder and its auto-created data folder (only under `%TEMP%\mm-h1`, never a caller-supplied `opts.data`). `stop({ keep: true })` keeps them for a post-run scan.
- `planning/app/checks/lib/profiles.mjs`: `stop()` removes the auto-created data + `-profiles` registry folders after the processes exit.
- `planning/app/checks/codex-instrument-export-safety.mjs`: scans after the first stop, so it uses `stop({ keep: true })`; the `finally` stop removes everything. (Outside the task's Owns list; one-line change needed to keep that check correct.)
- `scripts/qa-ui/run.mjs`: result folders and focus-log folders go through `makeTemp()` and are removed on process exit (also after failure).
- `MM_KEEP_TEMP=1` keeps folders for debugging.

## Weekly prune
`npm run maint:check` now prunes our own temp folders (`scripts/maintenance/check.mjs`, `lib.mjs`): exact prefixes only, children of `mm-h1` individually (the root is never deleted), older than 48 h by newest modification time, skipped when `owner.pid` names a live process. `--prune-dry`, `--no-prune`. Documented in `docs/MAINTENANCE.md`.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/maintenance.test.ts`: 10 tests, 10 pass (new: prefix match, age, live owner, non-ours kept).
- `npm run typecheck`: clean.
- `npm test`: tests 4372, pass 4369, fail 0, skipped 3.

## Not done / follow-ups
- Other tools still create temp dirs without cleanup and are outside this task's Owns: `scripts/bench/coldstart.mjs` (mm-coldstart-), `scripts/dist.mjs` (mm-eb-), `scripts/drill/drill.ts` (mm-drill-). The weekly prune covers them; a cleanup follow-up can be queued by the manager (task has no "Manager stop").
- Harness checks that supply their own `opts.data` are not auto-deleted (by design).
- `planning/reports/MAINT-2026-11-13.md` was written by the run (not committed as part of the code change).

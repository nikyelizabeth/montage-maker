# Weekly maintenance (dependency upkeep)

Two commands, both in `scripts/maintenance/` (logic in `lib.mjs`, tested offline by `test/maintenance.test.ts`).

## `npm run maint:check`
Changes nothing except the report, the queue task files below, metrics history, and our own stale temp folders (see **Temp prune**). Writes `planning/reports/MAINT-<date>.md` with:
- **Build / iteration metrics**: cold `npm run typecheck`, `npm run build` (electron-vite has no per-target CLI, so one full build; main/preload/renderer sizes come from `out/`), `npm test` wall time, and renderer bundle size per entry. History: `planning/reports/maint-metrics.json`. **WARN** (never fail) when a metric grows >25% over the 4-week median or crosses a budget (below). Use `--no-timings` to reuse the last history sample only; `--no-test` / `--no-build` / `--no-typecheck` skip individual legs.
- **Check harness health**: from local `planning/logs/check-stats.jsonl` (qa:ui + hw.ps1 check runs via `planning/app/checks/lib/check-stats.mjs`) — 10 slowest checks and quarantine candidates (passed only after retry >2 times in 7 days). Nothing is auto-deleted or skipped.
- **Retirement candidates**: `oneoff` checks whose `retire-after` release is already published (git tags `v1.*`); manager may move them to `planning/app/checks/_retired/`.
- **Security**: `npm audit --omit=dev`, sorted by severity, with the available fix.
- **Patch / Minor / Major**: `npm outdated`, split by how far `latest` is from what is installed.
- **Electron**: installed, latest in the same major, latest stable overall.
- **Pinned native sources**: FFmpeg and the libraries in `scripts/ffmpeg/versions.json` against upstream tags (GitHub/GitLab tag API, no tokens), and JUCE (from its vendored header) against the latest JUCE tag. Commit-hash pins and libraries without a GitHub/GitLab tag source are listed as "not checked".
- **Errors**: network or tool failures are listed there and never abort the run.

It also writes one queue task per major npm update and per outdated FFmpeg/JUCE/pinned library to `planning/queue/3600mu-MAINT-<name>-<version>.md` (Lane A, Release next; existing files are not overwritten). Use `--no-tasks` to skip them, `--out=<dir>` / `--queue=<dir>` to redirect.

### Iteration budgets
Stored in `planning/reports/maint-metrics.json` as `budgets`. On the first sample they are set to **today's value × 1.30**. Edit that file (or docs note in a follow-up) if a deliberate growth is accepted. Current keys: `typecheck_ms`, `build_ms`, `test_ms`, `bundle_main_bytes`, `bundle_preload_bytes`, `bundle_renderer_bytes`.

### Check registry
Every `planning/app/checks/*.mjs` starts with one header line:

`// check: <smoke|regression|oneoff> owner=<task id> retire-after=<version|never>`

`test/checkRegistry.test.ts` fails if a new check file has no tag. Re-run classification with `node scripts/maintenance/tag-checks.mjs` (idempotent; `--retag` rewrites).

### Temp prune
Test harnesses and tools leave folders in `%TEMP%` when a run is killed. `maint:check` removes only folders with our exact names: children of `mm-h1\` (harness data/work), `mm-qa-*`, `mm-coldstart-*`, `mm-eb-*`, `mm-ci-smoke-*`, `mm-drill-*`, `mm-health-*` (list: `OWN_TEMP_PREFIXES` in `lib.mjs`). A folder is removed only when nothing in it changed for 48 h and no live process id in its `owner.pid` exists. Nothing else in `%TEMP%`, no profiles, keys or user data is touched. `--prune-dry` lists without deleting, `--no-prune` skips. The report has a "Temp prune" line with counts and MB freed. Harnesses (`lib/fresh.mjs`, `lib/profiles.mjs`, `qa:ui`) also delete their own folders at the end of a run; set `MM_KEEP_TEMP=1` to keep them while debugging.

## `npm run maint:apply -- --level=patch|minor`
Applies only patch (default) or minor updates within the **same major**, Electron included. Never majors, never FFmpeg/JUCE. Steps: edit versions in `package.json` (keeps `^`/`~`), `npm install`, then `npm run typecheck`, `npm test`, `npm run build`.
- `--dry` prints the plan and changes nothing.
- On success: report `planning/reports/MAINT-apply-<date>.md`; review and commit `package.json` + `package-lock.json`.
- On any failure: `package.json` and `package-lock.json` are restored exactly, `npm install` re-syncs `node_modules`, and each package is retried alone (failing step only) to name the culprit (`--no-isolate` skips this). A queue task is written for each culprit.

## Reading the report
Security rows first. Patch rows are normally safe to apply. Minor rows may change behaviour (Electron minors especially: run the app harness). Major rows, FFmpeg and JUCE are never applied by the tool: they become task files with risks and checks.

## Rolling back
If a commit made from `maint:apply` misbehaves later: `git revert <sha>` then `npm install`. If the tool died halfway: `git checkout -- package.json package-lock.json` then `npm install`.

## Scheduling
The tool does not schedule itself; the manager wires a weekly run (planning side).

# Weekly maintenance (dependency upkeep)

Two commands, both in `scripts/maintenance/` (logic in `lib.mjs`, tested offline by `test/maintenance.test.ts`).

## `npm run maint:check`
Read-only. Writes `planning/reports/MAINT-<date>.md` with:
- **Security**: `npm audit --omit=dev`, sorted by severity, with the available fix.
- **Patch / Minor / Major**: `npm outdated`, split by how far `latest` is from what is installed.
- **Electron**: installed, latest in the same major, latest stable overall.
- **Pinned native sources**: FFmpeg and the libraries in `scripts/ffmpeg/versions.json` against upstream tags (GitHub/GitLab tag API, no tokens), and JUCE (from its vendored header) against the latest JUCE tag. Commit-hash pins and libraries without a GitHub/GitLab tag source are listed as "not checked".
- **Errors**: network or tool failures are listed there and never abort the run.

It also writes one queue task per major npm update and per outdated FFmpeg/JUCE/pinned library to `planning/queue/3600mu-MAINT-<name>-<version>.md` (Lane A, Release next; existing files are not overwritten). Use `--no-tasks` to skip them, `--out=<dir>` / `--queue=<dir>` to redirect.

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

# OPS-track-planning-files — report

Result: done
Agent: claude
Lane: A (montage-maker-dev, develop)

## What / why
`planning/` is in `.gitignore`, so designs, roadmap, reports and rules were not versioned. Owner requires them in the repo. Force-added the set listed in the task; no source, native or test files touched.

## Commits
- `2d756379` 1.6.8 OPS: track planning designs, roadmap, reports, rules (were gitignored) (Claude) — 4552 files, 216139 insertions. Includes the new rule line in `planning/CURRENT-RULES.md` (section "Tracked planning files").
- This report and the CODEX-LOG line: committed in the follow-up commit that adds this file.

## Verification
- Before: `git status --ignored --short planning/designs planning/roadmap planning/reports ...` listed `!!` entries (designs directory fully ignored; roadmap and reports ignored; `planning/app/checks` and `planning/app/*.mjs` ignored).
- After `git add -f` + commit: `git status --ignored --short planning/designs` returned no output (no ignored files left under designs).
- Board counts (`planning/designs/concept/`): 103 `*.dc.html`, 103 `*.png` (Glob counts). Also tracked: `canvas.json`, `INDEX.md`, `README.md`.
- Tests: not run. This is a docs/planning-only change with no code, so `npm run typecheck` and `npm test` were not needed.

## Deviations / notes
- `planning/reports/*.md` and `planning/reports/fidelity/*.png` were added with globs, not the whole directory, so ignored `.json` harness outputs were left out, as the task specified (.md + png only).
- Secret scan of the added harness scripts: 6 files contain fixture passwords (e.g. `Isolated-piano-password-7391!`, `ghost-pass-1`) for isolated test profiles. They are test fixtures, not credentials; left as is.
- `planning/CODEX-TASK.md` was already modified in the working tree on entry (the runner's promotion of this task). It was not committed, per the dirty-tree rule. Its `Status:` was set to `done` in the working copy only.
- `Testing/` (untracked, not part of the task) was left alone.
- The task text's commit message had no `(Claude)` suffix; it was added per CURRENT-RULES section 5.

## Follow-ups
None.

# Task

Status: queued
Model: haiku
Id: UX-rename-baseline-signoff-b
Release: 1.6.9
Lane: A
Size: medium
Depends: UX-rename-baseline-signoff (partial, CP3 combined-mirage committed fa137640)
Owns: test/ui/baselines (1366x768@100 PR rows, only rows proven rename-only), planning/reports/fidelity/UX-rename-*.png, planning/reports/UX-rename-baseline-signoff.md, planning/reports/UX-rename-baseline-signoff-b.md, planning/app/checks/rename-pairs.mjs (new, optional), planning/CODEX-LOG.md (one line)
Must-not-touch: src/ (no product change), internal ids ('combined', settings, project fields, IPC, CSS classes), music-* and library-* and settings-* and gallery-* baselines (not in scope), docs/help/video/export-estimate-and-assistant.md

# Goal

Finish checkpoint 3 of UX-rename-baseline-signoff: decide, per row, whether the 1366x768@100 diff is explained by the chrome/label change, refresh only the proven rows, and leave every other row at HEAD. Then copy the onboarding shot the manager asked for.

## Background (from UX-rename-baseline-signoff, 2026-11-09)
- Two qa:ui runs at `--matrix=pr --only=1366x768@100` agree: pass 168, fail 34, untested 5.
- `--update-baselines` rewrote 39 rows. Only `combined-mirage-1366x768@100` was proven rename-only (bbox 362,9-740,21 = Music Video title label), committed fa137640. The rest were restored.
- 26 in-scope rows (video, combined, convert, split, jobs, home, dialog-command-search, profile, player; x3 themes) have bounding boxes that reach the page body (y up to 767). Not proven chrome-only. Not refreshed.
- The old HEAD images could not be viewed in that session (git checkout refused), so the proof was never done.

## Checkpoints
1. Pairs: produce HEAD-vs-current pairs for the 26 rows. Preferred: a small script `planning/app/checks/rename-pairs.mjs` that reads `git show HEAD:test/ui/baselines/<row>.png` (or the blob via `git cat-file`) and writes `planning/reports/fidelity/rename-pairs/<row>-before.png`, plus the current shot `planning/app/shots/qa-ui/<row>.png` copied as `<row>-after.png`. Done when the 26 before/after pairs exist, and the script prints each row's changed-pixel bbox.
2. Read each pair (before and after) with the Read tool. For each row list in the report: the changed element(s) and whether they are chrome (top band 0-73 px: menu row, page pill, title label, Ctrl K/Lock, undo/redo, AI) or body. Body diffs that are harness state (different fixture content, open popup, different project name) are NOT rename; they are recorded as "state drift". Decide per row: refresh (chrome/label only), or keep at HEAD with the cause.
3. Refresh only the rows where every changed element is chrome/label: `npm run qa:ui -- --matrix=pr --only=1366x768@100 --update-baselines`, then `git add -f` only those rows, commit `(Claude)`, then `node planning/app/restore-baselines.mjs`. Done when `git status --short test/ui/baselines` lists only the rows you did not commit, and the report names each committed row with its cause.
4. Copy `planning/app/shots/onboarding-1440x900/onboarding-step2-what-to-make.png` to `planning/reports/fidelity/UX-rename-onboarding-1440x900-step2-what-to-make.png`. Use the Write tool or a permitted command; if refused, record it as a gap (do not retry in a loop).
5. Re-run `npm run qa:ui -- --matrix=pr --only=1366x768@100` once after the restore; quote the summary line. Expected: fewer fails than 34 by one per committed row. Record the new count honestly.
6. `npm run typecheck`, then `npm test` and `npm run build` once before the last commit; quote the summary lines.
7. Report `planning/reports/UX-rename-baseline-signoff-b.md` (Agent, Result, per-row table with cause), one CODEX-LOG line, Status done.

## Manager decisions
- Refresh is allowed only where the diff is chrome/label only. "Probably chrome" is not enough: if a body diff is unexplained, keep the row at HEAD and name it. Never refresh a row to make a diff pass.
- Settings, gallery, music and library rows are out of this task.
- Do not re-shoot the studio bar shots (already in planning/reports/fidelity/UX-rename-*.png).
- The 3495bb docs chip shot is not part of this task.
- Model: Haiku (rows are a visual check of PNG pairs, the Read tool is enough; if a pair is ambiguous, keep the row at HEAD).

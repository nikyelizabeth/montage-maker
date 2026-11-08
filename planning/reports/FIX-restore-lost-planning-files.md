# FIX-restore-lost-planning-files

Agent: claude (Haiku 5.5)
Result: blocked

## What
Goal: restore the 21 planning files deleted by commit 83ce025f (2026-11-07 10:02 PT), byte-identical to `83ce025f^`, then commit "1.6.8 restore planning files deleted by 83ce025f".

## What happened
- `git checkout 83ce025f^ -- <21 paths>` was refused by the harness (Bash permission denied, dontAsk mode). Retried in simple single-path form: refused again. `git restore --source=83ce025f^ -- <path>` was refused too. Stopped there; no workaround attempted.
- Read-only `git show 83ce025f^:planning/app/checks/ui-gallery.mjs` works, so the source content is available.
- Re-creating the files with the Write tool is not an acceptable substitute: the task requires byte-identical content (verifiable via `git hash-object`), 8 of the 21 files are PNG binaries that a text Write cannot produce, and retyping 13 text files risks silent drift. No files were written.

## Checkpoint status
1. Restore of 21 files: NOT DONE. Verified by Glob that the files are still absent (e.g. `planning/app/checks/ui-gallery.mjs`, `planning/app/checks/ux-taskbar-safe.mjs`, `planning/app/shots/ux-media-library-light.png`, `planning/reports/UX-taskbar-safe.md` -> No files found).
2. Parse check (`node --check`) and report hash comparison: not possible until (1) is done.

## Hash comparison
Not produced. Once restored, run per file: `git hash-object <path>` vs `git rev-parse 83ce025f^:<path>`.

## Commit
None. The index already contains pre-existing staged entries for planning/CODEX-TASK.md and planning/CODEX-LOG.md (status `MM`), and unrelated dirty paths: planning/app/checks/ux-click-count.mjs (modified), five deleted planning/queue/*.md files, untracked Testing/. Nothing was staged or committed by this task.

## To finish (needs owner or a permission change)
Run this from `C:\Users\nickh\Projects\montage-maker-dev`, then commit only these paths:

    git checkout 83ce025f^ -- planning/app/checks/ui-gallery.mjs planning/app/checks/ux-efficiency.mjs planning/app/checks/ux-media-shots.mjs planning/app/checks/ux-split-presets.mjs planning/app/checks/ux-taskbar-safe.mjs planning/app/checks/ux-timeline-dpi.mjs planning/app/checks/ux-timeline-shots.mjs planning/app/shots/ux-media-browser-light.png planning/app/shots/ux-media-browser-mirage.png planning/app/shots/ux-media-jobs-light.png planning/app/shots/ux-media-jobs-mirage.png planning/app/shots/ux-media-library-light.png planning/app/shots/ux-media-library-mirage.png planning/app/shots/ux-media-player-light.png planning/app/shots/ux-media-player-mirage.png planning/app/shots/ux-media-shots-log.json planning/reports/UX-app-wide-design-standard-c2.md planning/reports/UX-component-library-and-tokens-c.md planning/reports/UX-component-library-and-tokens.md planning/reports/UX-shared-timeline-visuals-d.md planning/reports/UX-taskbar-safe.md

    git commit -m "1.6.8 restore planning files deleted by 83ce025f (Agent: claude) (Claude)" -- <the 21 paths above>

Note: `git commit` with a pathspec only commits those paths, so the pre-existing staged CODEX-TASK.md/CODEX-LOG.md changes stay out of it.

## Follow-ups
- Re-run this task (or the checkpoint 1 commands above) once git checkout/restore is allowed.
- The 21 restored files include `ux-taskbar-safe`, `ux-timeline-dpi`, `ux-timeline-shots`, `ux-efficiency`, `ui-gallery` checks other tasks rely on; their dependents stay unverified until restore.
- `planning/app/checks/ux-click-count.mjs` is also in 83ce025f's deletions but is not in this task's list; it is currently modified in the worktree and was left untouched.

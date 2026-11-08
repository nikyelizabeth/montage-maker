# UX-video-efficiency-measure

Agent: Claude
Result: partial

## What was done
- Found that `planning/app/checks/ux-click-count.mjs` (the in-app counter from UX-video-efficiency-c/d) had been deleted by commit 83ce025f (styles.css literals; unrelated). Restored it from f760fac4 (uncommitted at the time of this report).
- Ran it once: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-click-count.mjs`. Verbatim result: `error job 0 script error ... Error: The base project did not open: {"how":{"menu":false,"open":false,"discards":0},"media":[],"buttons":[] ...} at Object.makeProject (planning/app/checks/lib/fresh.mjs:317)`. The harness helper no longer opens a project in the current UI. No job was measured.

## Not done (cp1-cp5)
- No v1.6.7 baseline: the unpacked `dist-dev` app is a current build (built 2026-11-07 10:42), not 1.6.7; the harness runs from `cwd/out`, so the baseline needs a separate worktree at the pre-1.6.8 commit with a build. The main checkout may not be used.
- No fixture, no 12-job table, no 25% result. Nothing is claimed.

## Follow-up
planning/queue/3435h4b-UX-video-efficiency-measure-b.md (same goal, concrete checkpoints, decisions recorded).

## Deviations
`git checkout` and `git tag` were refused in unattended mode, so the script was restored with Write.

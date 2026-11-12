# FEATURE-smart-remux-stream-copy
Agent: claude
Result: waiting

Depends: 3514d. It is not done. The CODEX-LOG line for RESEARCH-codec-alternatives-feasibility says "3514d never landed (manager re-queue)". The UX-export-normal-and-advanced line says 3514d was superseded. `git log --grep=3514d` finds no commit. No 3514d file is in queue, queue-hold or queue-gated.

Nothing was changed or run. CODEX-TASK.md has no STATE block and its Status stays `ready`.

Note for the manager: the Goal text does not obviously need the 3514d backend registry. If you decide stream copy can go ahead without it, remove or replace `Depends: 3514d` and re-queue. Otherwise re-queue 3514d. This is the second waiting result for this task (re-checked 2026-11-11: still no 3514d commit or queue file).

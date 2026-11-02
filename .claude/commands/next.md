---
description: Run the task planned in Claude chat (planning/TASK.md), then write planning/REPORT.md
---
You are running a task that was planned in Claude chat. The planner can read this repo but can't run commands here, so it relies on your report.

1. Read `planning/TASK.md`. If its `Status:` line is not `ready`, stop and reply with one line saying there is no ready task.
2. Follow `CLAUDE.md` and the docs it names. Do exactly the scope in TASK.md: nothing more. If TASK.md conflicts with HANDOFF, CHECKLIST or the specs, or something blocks you, stop and explain the problem in the report rather than guessing.
3. Implement in small steps. Run `npm run typecheck` and the relevant tests (the full `npm test` before any commit). Consult `senior-engineer` / `qa-engineer` only if TASK.md asks for it or CLAUDE.md's triggers clearly apply.
   In-app checks: when the task touches UI behaviour, do what you can of its manual checks yourself with the isolated test instance, following `planning/app/README.md` (build, start, a short check script per behaviour, screenshot, stop). Report each as pass/fail with its screenshot path; leave only what can't be checked that way for the user.
4. Commit only if TASK.md says to, using its commit message if one is given. Update HANDOFF/CHECKLIST only when TASK.md says the step completes.
5. Overwrite `planning/REPORT.md` with these sections, keeping it concise:
   - `Task:` the id from TASK.md · `Result:` done / partial / blocked
   - `Changes:` files touched, with a short note each
   - `Commits:` hash + message (or "none")
   - `Checks:` typecheck and test results (counts, any failures verbatim but trimmed)
   - `Agent findings:` only if one was consulted
   - `Deviations / open questions:`
   - `In-app checks:` each check run, pass/fail, screenshot path (or "none")
   - `Manual checks needed:` things only the user can verify in the app
   Also copy the finished report to `planning/reports/<Id>.md` (create the folder if needed), so earlier reports aren't lost when the next task overwrites REPORT.md.
6. Change the `Status:` line in `planning/TASK.md` to `done` (or `blocked`).
7. Reply in chat with one line: the Result and "report written".

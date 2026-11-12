# Task lint — stage-2 call sites (checklist)

Report-only handoff validator from Replan B4 / `PROC-task-lint-and-handoff-spec`. Script: `scripts/task-lint.mjs`. Command: `npm run task:lint -- <file|dir> [...]`.

Related: `scripts/README.md` (inventory row), `planning/reports/PROC-task-lint-and-handoff-spec.md`, `planning/reports/PROC-task-lint-readme-runner-stage2.md`.

## When to invoke

| Call site | What to lint | Blocking? |
|---|---|---|
| Runner, after promoting a queue file into `CODEX-TASK.md` / `CODEX-TASK-B.md` | The single promoted task file only | **No** until a manager gate says otherwise — log stdout, continue the session |
| Manager / author, when writing or reviewing a **new** queue or proposed-task file | That file (or a small new-files dir) | Optional locally; report-only for stage 2 |
| CI (future, after Actions are owner-enabled) | New/changed task markdown on the PR only | Report-only until a release process gate upgrades it |

Invoke on **new or newly promoted** task files. Do not batch-lint the entire historical `planning/queue/` or `planning/queue-b/` as a gate.

## Command

```text
npm run task:lint -- planning/CODEX-TASK-B.md
npm run task:lint -- path/to/new-or-promoted-task.md
```

Exit codes: `0` no errors (warnings OK), `1` errors found, `2` usage/path error. Callers that are still report-only must log output and **must not** abort promotion or the agent session on exit `1`.

## Non-goals (stage 2)

- **No mass rewrite** of existing queue files to silence lint.
- **No auto-edit** of task markdown by the linter or runner.
- **Do not enable** GitHub Actions or change `.github/workflows` enablement in this stage.
- **Do not patch** `planning/run-agents.ps1` without an explicit manager approval in-session (Must-not-touch until then). Patch sketch lives in `planning/reports/PROC-task-lint-readme-runner-stage2.md`.

## Manager decisions carried forward

1. Schema-risk detection is header-scoped (Owns / Goal), not Binding-rules body text.
2. `Requested:` is warn-on-old / error-on-proposed (and Start-NOW).
3. Stage 1 left queue files unedited; stage 2 stays report-only until a gate.

## Done when (this checklist)

- Inventory documents `task:lint` and "never edits queue files".
- This file names the command, call sites, and non-goals above.
- Runner wiring is either manager-approved and landed, or recorded as **needs manager** with an exact patch sketch in the stage-2 report.

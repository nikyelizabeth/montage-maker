# Montage Maker — working rules for Claude Code

Windows Electron + React + TypeScript + FFmpeg desktop app. This worktree (`montage-maker-dev`) is branch `develop`, development identity. Phase D is in progress.

## Authority (read these, don't duplicate them here)
1. `docs/HANDOFF.md` — current state, "Exact next step", unresolved issues. Updated at each stage commit.
2. `docs/CHECKLIST.md` — stage scope and status.
3. `docs/spec/*`, `docs/PHASE-D-INTEGRATION.md` (interfaces + integration hazards), `docs/SECURITY.md`.
4. `docs/spec/2026-11-01-phase-d-decisions.md` — product decisions for D5, D7, D10, D11, D12.
If this file and those docs disagree, the docs win. Read only the sections you need.

## Never touch stable 1.2.0
- Don't edit, build, package or run tests in the main checkout `..\montage-maker` (`master`, `stable/*`, tags `v1.*`). Never `npm run dist:stable` here.
- Never read or write `%APPDATA%\Montage Maker Stable`, `%LOCALAPPDATA%\Programs\Montage Maker`, `Videos\Montage Maker`, or `C:\Users\nickh\Montage Maker Backups`.
- Tests and manual runs use isolated data (`MONTAGE_USER_DATA` / `MM_DATA` under `%TEMP%`).

## How to work
- Claude Code (you) is the primary developer: plan, implement, test, commit.
- Small validated Git checkpoints: one focused change per commit on `develop`; `npm run typecheck` and `npm test` (or the relevant `test/*.test.ts`) pass before each commit. One commit per completed stage step, with HANDOFF/CHECKLIST updated in that commit.
- Keep usage low: targeted Grep and line-range reads, no repo surveys, run only the tests that matter until the checkpoint, concise reports.
- Don't start new Phase D work unless the user asks for it or HANDOFF's "Exact next step" is the task.

## Review agents (`.claude/agents/`, read-only)
Both are optional, never run by default, never run in parallel, and never for small or routine changes.
- `senior-engineer` — consult **before implementing** a substantial architectural or security-sensitive change: new windows/processes/IPC or sessions, keyring/crypto/protected media/staging, job queue, project format or migrations, preview–export pipeline. Once per design, not per edit.
- `qa-engineer` — consult at **major validation checkpoints**: end of a checklist stage, or before a commit touching export/preview parity, encryption, recovery or jobs. Give it the test/typecheck output; it does not run commands.
- Brief them tightly: goal, changed or planned files (paths + symbols), relevant spec section, and your specific question. They return concise findings (verdict, blockers, ranked recommendations).
- You decide what to act on; record accepted findings and deferred risks in HANDOFF ("Unresolved issues" / Verification log).

## Planning in Claude chat
Tasks are planned in Claude chat and written to `planning/TASK.md` (gitignored). `/next` runs a `ready` task and writes `planning/REPORT.md` for the planner to read. Don't edit TASK.md apart from its Status line.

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

## Checks: keep them minimal (owner's instruction, 2026-11-02)
- While working: `npm run typecheck` and only the test files that cover what you changed (`node --import ./test/ts-hooks.mjs --test test/<file>.test.ts`). Add a small test for new pure logic only where it is cheap.
- Full `npm test` and `npm run build`: once, before the **last** commit of a stage or a release-prep task, not before every commit. (The automatic release script runs the full suite, typecheck, build and a smoke start of the built app anyway.)
- In-app harness checks: only for UI behaviour that unit tests can't show, and only the one or two checks that matter most. Skip screenshots of unchanged areas.
- Review agents (`qa-engineer`, `senior-engineer`, both on Sonnet): `qa-engineer` only at the end of a whole stage; `senior-engineer` only for the written design of new architecture. Never both for the same step.
- This does not relax tests for encryption, keys, locking, protected media, or preview/export agreement: those keep their tests.
- If a task's own text asks for more or fewer checks than this section, follow the task text.


## Before changing code (EN-2)

Read docs/MAP.md and the README/contract for every module you will touch before substantial changes. Respect public interfaces, permitted/forbidden dependency directions, invariants, security and recovery gates. Never bypass central security, project-state or media-access contracts. Name touched modules and acceptance criteria; keep changes bounded, run relevant checks and quote actual test output. Never quarantine encryption, data-integrity, recovery or recording-safety tests. Regenerate/check the codebase map after source/contract changes.


## AI change discipline (MT-5)

- Name bounded acceptance and touched modules; read their contracts.
- Make focused changes with relevant tests and no unrelated refactor.
- Obtain independent review for significant risk under the applicable task/gate; never infer approval.
- Explain why/what and quote actual test output; never fabricate a pass.
- Never quarantine security, data-integrity, encryption, project-recovery or recording-safety tests.

New UI follows docs/spec/ux-guidelines.md and reuses shared components/design tokens; studio variants need a written reason and consistency QA.

A user-visible feature is not done without its current docs/help page and real app-harness screenshots where relevant; each newly possible journey stage ships a truthful tutorial (HD-1/2).

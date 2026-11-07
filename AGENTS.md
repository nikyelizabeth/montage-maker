# Agent working contract

Follow CLAUDE.md and planning/CODEX-HANDOFF.md; owner autonomy and release gates remain authoritative.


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

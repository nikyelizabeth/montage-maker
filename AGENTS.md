# Agent working contract

Follow CLAUDE.md and planning/CODEX-HANDOFF.md; owner autonomy and release gates remain authoritative.


## Before changing code (EN-2)

Read docs/MAP.md and the README/contract for every module you will touch before substantial changes. Respect public interfaces, permitted/forbidden dependency directions, invariants, security and recovery gates. Never bypass central security, project-state or media-access contracts. Name touched modules and acceptance criteria; keep changes bounded, run relevant checks and quote actual test output. Never quarantine encryption, data-integrity, recovery or recording-safety tests. Regenerate/check the codebase map after source/contract changes.

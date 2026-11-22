# Task

Status: queued
Id: 4883-IX-contract-audit
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: docs/spec/pro-ingest-interchange.md, docs/DEPENDENCIES.md, docs/roadmap/
Must-not-touch: stable checkout/data, runner/release scripts, src/, other lanes' active ownership
Tests: none beyond docs:map:check; typecheck unchanged
Depends: 4882-PQ8-refresh
Output: commit SHA, the spec file, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4. Covers: PW-1, PW-4, PF2-3; E02/I03/I04 evidence.

## Goal
Write docs/spec/pro-ingest-interchange.md: traceability of every PW-1/PW-4/PF2-3 criterion to a task id in this release, exact audited file ownership and test commands per task, predecessor completion (advanced timeline 1.8.0, multicam 1.8.1, SP-1 metadata retention) cited with commit SHAs, gate decisions (G-MEDIA etc.: none approved = existing engine only). Existing anchors to reuse: src/shared/music/timebase.ts, src/shared/library.ts, src/main/library/prepare.ts, src/main/proxies.ts.

## Numbered checkpoints
1. Audit the codebase and CHECKLIST for what exists (interchange, offload, conform, iXML/BWF, relink). Done when found vs missing is listed per task.
2. Write the spec and traceability table. Done when no PW-1/PW-4/PF2-3 criterion is unmapped and later tasks' Owns/tests are refreshed in the spec (edit queue Owns lines only if wrong).
3. Commit. Done when docs:map:check passes and the report is written.

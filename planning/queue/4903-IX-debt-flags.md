# Task

Status: queued
Id: 4903-IX-debt-flags
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: docs/DEBT.md, docs/FLAGS.md, docs/spec/pro-ingest-interchange.md, test/ingest-access.test.ts
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/ingest-access.test.ts; final full npm test and build
Depends: 4899-IN-ingest-proxies; 4901-CF-conform-apply
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4. Covers: MT-1 (one debt item), MT-3 (flags), D-005.

## Goal
Pay one relevant item from docs/DEBT.md (say which, or say the register has nothing relevant), record any new flag in docs/FLAGS.md with retirement criteria, remove flags whose criteria are met (never a fallback needed for project recovery), and add path-specific no-plaintext / lock / profile-switch tests for the new ingest and interchange paths (D-005).

## Numbered checkpoints
1. Audit (generic checkpoint 1).
2. Implement. Done when path-specific no-plaintext/lock/profile-switch tests and current contract reconciliation pass; any unresolved high risk blocks the affected feature/release; retirement decisions cite gates, recovery compatibility and test evidence.
3. Validate, document, commit (generic checkpoint 3).

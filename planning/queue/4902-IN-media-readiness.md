# Task

Status: queued
Id: 4902-IN-media-readiness
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: docs/spec/pro-ingest-interchange.md, docs/benchmarks/real-world/, test/ingest-backend-parity.test.ts
Must-not-touch: stable checkout/data, runner/release scripts, src/ product code except as needed for the parity test hooks, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/ingest-backend-parity.test.ts; final full npm test and build
Depends: 4901-CF-conform-apply
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4. Covers: E02/I03/I04/T03 evidence.

## Goal
Evidence note: separate theoretical / planned / tested / approved scope for the media-engine items relevant to ingest/conform (E02, I03, I04). No new process or adoption without a recorded gate. Parity test: CPU fallback vs hardware path for proxy/sync results; protected-profile parity where touched.

## Numbered checkpoints
1. Audit (generic checkpoint 1).
2. Write evidence + parity test. Done when current-path interchange/conform tests pass regardless of any migration decision, and parity is measured if an adapter was touched.
3. Validate, document, commit (generic checkpoint 3).

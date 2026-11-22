# Task

Status: queued
Id: 4894-IN-offload-copy
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/main/ingest/offload.ts, test/ingest-offload.test.ts, docs/help/video/ingest.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/ingest-offload.test.ts; final full npm test and build
Depends: 4893-IN-offload-manifest
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4 ingest. Covers: PW-4.

## Goal
Checksum-verified card offload copy to one or two destinations: read source once, hash while copying, re-read and verify each destination independently, source never modified, runs as a job with cancel/resume, I/O prioritised below interactive/RT work.

## Numbered checkpoints
1. Audit (generic checkpoint 1) incl. existing jobs queue and file copy helpers.
2. Implement. Done when fault-injection tests prove each destination is verified independently, source hashes are unchanged and corrupt/short copies never report success; cancel/resume and lock/profile change leave only recoverable encrypted partials for protected profiles.
3. Validate, document, commit (generic checkpoint 3).

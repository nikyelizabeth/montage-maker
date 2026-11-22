# Task

Status: queued
Id: 4893-IN-offload-manifest
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/shared/ingest/, test/ingest-manifest.test.ts, docs/spec/pro-ingest-interchange.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/ingest-manifest.test.ts; final full npm test and build
Depends: 4883-IX-contract-audit
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4 ingest. Covers: PW-4.

## Goal
Pure shared offload manifest model: per-file size, mtime, hash (xxHash/MD5/SHA-256 selectable; use permissive-licence implementations, record in DEPENDENCIES), per-destination verification state, resumable. Protected-profile metadata stays isolated.

## Numbered checkpoints
1. Audit (generic checkpoint 1).
2. Implement. Done when manifest tests cover changed source, same-volume/path aliases, duplicate names, large lengths, interruption/restart and isolated protected metadata; an unverified file can never become verified.
3. Validate, document, commit (generic checkpoint 3).

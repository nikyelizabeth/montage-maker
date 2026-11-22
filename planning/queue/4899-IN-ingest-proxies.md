# Task

Status: queued
Id: 4899-IN-ingest-proxies
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/main/library/prepare.ts, src/main/proxies.ts, test/ingest-proxies.test.ts, docs/help/video/ingest.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/ingest-proxies.test.ts plus test/library-prep.test.ts, test/library-protect.test.ts; final full npm test and build
Depends: 4896-IN-metadata-organise
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4 ingest. Covers: PW-4 (automatic proxies), SP-1/SP-3.

## Goal
Automatic proxy generation after a verified offload, via the existing proxy/prepare system: proxy keeps reel/timecode/metadata and a source-hash binding that conform relies on. Full-res export always uses originals. Low-tier machines get measured limits; no real-time extreme-resolution claim.

## Numbered checkpoints
1. Audit (generic checkpoint 1).
2. Implement. Done when proxy tests verify source/proxy binding, metadata persistence, cancellation/stale hashes and protected isolation (no plaintext proxy for protected media); export uses originals; low-tier resource limits are measured.
3. Validate, document, commit (generic checkpoint 3).

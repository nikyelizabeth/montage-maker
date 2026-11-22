# Task

Status: queued
Id: 4900-CF-conform-match
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/shared/ingest/conform.ts, test/conform.test.ts, docs/help/video/conform.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/conform.test.ts; final full npm test and build
Depends: 4899-IN-ingest-proxies; 4892-IX-roundtrip-fixtures; 4897-IN-timecode-sync
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4 finish/deliver. Covers: PF2-3.

## Goal
Candidate matching of proxies/offline clips to camera originals by source timecode, reel, clip name and content hash over the existing relink and asset graph; explain match reasons and conflicts; refuse ambiguous/missing/mismatched sources. Never pick the first same-name file; no cross-profile equality oracles.

## Numbered checkpoints
1. Audit (generic checkpoint 1) incl. existing relink code.
2. Implement. Done when conform fixtures cover renamed files, duplicate clip names, different reels/rates, partial ranges, hash conflicts, missing originals and profile boundaries, with a deterministic candidate/mismatch report.
3. Validate, document, commit (generic checkpoint 3).

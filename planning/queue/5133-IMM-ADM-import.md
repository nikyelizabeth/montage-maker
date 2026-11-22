# Task

Status: queued
Model: sonnet
Id: IMM-ADM-import
Release: 1.8.8
Slice: C (interchange and calibration)
Lane: A
Size: medium
Owns: src/main/admImport.ts (new), src/shared/music/admMapping.ts, src/main/importers (registration only), test/, test/fixtures/adm/ (small generated fixtures), docs/help/, docs/help/COVERAGE.md
Must-not-touch: stable checkout/data, runner scripts, original source files (never modified), audio engine
Tests: npm run typecheck; test/admImport.test.ts; npm test; npm run build; npm run docs:map:check
Depends: IMM-ADM-contract, IMM-object-model
Output: validated SHA(s), planning/reports/IMM-ADM-import.md

## Goal
Import ADM BWF/BW64 (axml + chna, RF64 > 4 GB) as beds + objects with position automation. Original file is never modified; source hash, writer/version and metadata (BWF/iXML) retained; unsupported ADM elements are listed and preserved, never silently dropped. Protected projects: decoded audio never plaintext on disk or in the shared cache.

## Checkpoints
1. Chunk parser (streaming, bounded memory, hostile-file limits: chunk size, element count, depth) + tests with generated fixtures (valid, truncated, huge chna, malformed XML, unsupported profile). Done when malformed files fail with a clear error and never crash.
2. Mapping into the model through commands (one undo step) + import UI entry through the existing import flow + help page. Done when a fixture round-trips: import -> save -> reopen -> same objects/positions; source file hash unchanged.
3. Verify: full tests/build; protected-profile import writes no plaintext temp (test). Done when outputs are quoted.

Acceptance: planning/replan/IMM-1.8.8-COMMON.md (binding). Commit: `1.8.8 immersive: IMM-ADM-import ... (Claude)`.

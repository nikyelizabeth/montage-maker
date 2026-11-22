# Task

Status: queued
Id: 4892-IX-roundtrip-fixtures
Release: 1.8.2
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: test/fixtures/interchange/, test/interchange-roundtrip.test.ts, docs/benchmarks/real-world/, docs/spec/pro-ingest-interchange.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/interchange-roundtrip.test.ts; final full npm test and build
Depends: 4891-IX-exchange-UI
Output: validated commit SHA(s), test output, report
Shared acceptance (binding, read first): planning/roadmap/drafts/1.8.2/SHARED-ACCEPTANCE-1.8.2.md
Journey stage: J4. Covers: PW-1 (Premiere/Resolve round-trip fixtures).

## Goal
Generated or owner-authorised Premiere and Resolve round-trip fixtures with provenance and app versions: cuts, transitions, speed, multicam, markers, audio levels, basic effects. Compare edit decisions and actual frame/audio output; expected unsupported mappings asserted in reports. Never install apps, create accounts or buy trials. If a reference app is unavailable mark the comparison partial and keep the exact recipe; never fabricate round-trip evidence.

## Numbered checkpoints
1. Audit (generic checkpoint 1); list which reference exports exist locally.
2. Build fixtures + tests. Done when fixture manifests/hashes/licences and per-format semantic/loss assertions pass and the report separates app-produced reference evidence from internal adapter round trips and untested external comparisons.
3. Validate, document, commit (generic checkpoint 3).

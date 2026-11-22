# Task

Status: queued
Model: haiku
Id: G-help-demo-later
Release: 1.8.11f
Lane: A
Size: small
Owns: docs/help/audio/ pages; docs/help COVERAGE entry; docs/whats-new; fixtures under test/fixtures/ (self-made only); planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; src/ product code
Tests: npm run typecheck; help coverage test; docs:map:check
Depends: G-engine-bridges, G-cinematic-roundtrip, G-acoustic-3d (skip any that ended deferred)
Output: commit SHA(s) + planning/reports/G-help-demo-later.md

## Goal
Help and tutorials for the shipped later items only; deferred bridges get a "not available yet" help note pointing at the licence note. Real harness screenshots only.

## Numbered checkpoints
1. Audit (shared).
2. Help + tutorials. Done when: pages + COVERAGE; tutorials run on fixtures in the harness; screenshots via `npm run help:shot`.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

# Task

Status: queued
Model: haiku
Id: G-help-demo-adaptive
Release: 1.8.11e
Lane: A
Size: small
Owns: docs/help/audio/ pages; docs/help COVERAGE entry; docs/whats-new; fixture under test/fixtures/ (self-made only); planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; src/ product code
Tests: npm run typecheck; help coverage test; docs:map:check
Depends: G-adaptive-simulator, G-adaptive-export
Output: commit SHA(s) + planning/reports/G-help-demo-adaptive.md

## Goal
Help and fixture tutorial: design an adaptive soundtrack, preview it with the simulator, export stems + definition. State plainly that Mirage ships no in-game runtime. Real harness screenshots only.

## Numbered checkpoints
1. Audit (shared).
2. Help + tutorial. Done when: pages (use, shortcuts, limits, troubleshooting) + COVERAGE; tutorial runs on the fixture in the harness; screenshots via `npm run help:shot`.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

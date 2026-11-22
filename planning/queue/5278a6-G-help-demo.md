# Task

Status: queued
Model: haiku
Id: G-help-demo
Release: 1.8.11c
Lane: A
Size: small
Owns: docs/help/audio/ game pages; docs/help COVERAGE entry; docs/whats-new; fixture project under test/fixtures/ (small, self-made audio only); planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; src/ product code
Tests: npm run typecheck; help coverage test; docs:map:check
Depends: G-batch-export, G-asset-validation, G-sfx-variations, G-loop-ambience
Output: commit SHA(s) + planning/reports/G-help-demo.md

## Goal
Truthful help and a fixture tutorial for the G1 journey: make SFX bank -> validate -> export to a folder. Real harness screenshots only; self-made CC0 fixture audio recorded in docs/DEPENDENCIES.md.

## Numbered checkpoints
1. Audit (shared).
2. Help + tutorial. Done when: each G1 feature has a page (use, shortcuts, limits, troubleshooting), COVERAGE lists them, the tutorial steps run on the fixture in the harness, screenshots copied with `npm run help:shot`.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

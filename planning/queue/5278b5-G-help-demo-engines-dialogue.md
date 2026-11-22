# Task

Status: queued
Model: haiku
Id: G-help-demo-engines-dialogue
Release: 1.8.11d
Lane: A
Size: small
Owns: docs/help/audio/ pages; docs/help COVERAGE entry; docs/whats-new; fixture under test/fixtures/ (self-made only); planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; src/ product code
Tests: npm run typecheck; help coverage test; docs:map:check
Depends: G-engine-profiles, G-dialogue-bank-export
Output: commit SHA(s) + planning/reports/G-help-demo-engines-dialogue.md

## Goal
Help and fixture tutorials for: export a bank to a Unity/Unreal/Godot folder; record, align and export dialogue. Real harness screenshots only.

## Numbered checkpoints
1. Audit (shared).
2. Help + tutorials. Done when: pages (use, shortcuts, limits, troubleshooting) + COVERAGE; tutorial steps run on the fixture in the harness; screenshots via `npm run help:shot`.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

# Task

Status: queued
Id: SF10-morph-cut
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: medium
Owns: src/main/enhance/, src/shared/montage/, src/renderer/src/components/ (morph cut controls only), test/morph*.test.ts (new), docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, frame interpolation internals (consume AE7 only)
Tests: npm run typecheck; test/morph*.test.ts (new); test/edit.test.ts; full npm test and npm run build before the release's last commit
Depends: AE7-AI-FI-frame-interpolation
Output: validated commit SHA, test output, preview screenshots

## Goal
Morph cut / jump-cut smoothing for talking-head footage (ADDENDUM-SUITE-FEATURES SF-10): local model or flow-based, previewed, with a fallback to a dissolve.

## Numbered checkpoints
1. Audit the cut list and transition code. Done when the reused transition path is named.
2. Morph at a selected jump cut using the flow interpolator from AE7, dissolve fallback if flow confidence is low. Done when a test checks that the fallback is used on a low-confidence synthetic cut.
3. Preview and undo, export parity, help page, screenshot.

## Binding
planning/replan/1.8.10-common-rules.md, rules 5, 6, 7. Protected footage: local processing only unless per-use consent is recorded.

## Manager decisions
- Local-first. No cloud call in this task.

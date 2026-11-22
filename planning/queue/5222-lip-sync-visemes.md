# Task

Status: queued
Id: lip-sync-visemes
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: medium
Owns: src/main/ai/, src/shared/documents/ (timing export only), src/main/export/ (viseme export format), test/viseme*.test.ts (new), docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, existing caption export formats
Tests: npm run typecheck; test/viseme*.test.ts (new); full npm test and npm run build before the release's last commit
Depends: AI-P-provider-registry
Output: validated commit SHA(s), test output, sample export file path

## Goal
Lip-sync data (owner 2026-11-12 19:07 PT, licence rule): generate mouth-shape (viseme) timing from dialogue using Whisper word timings plus an own phoneme mapping (or a permissive tool such as Rhubarb Lip Sync, MIT), export for animation or games.

## Numbered checkpoints
1. Audit the Whisper word timing output and the licence of any mapping tool (Rhubarb is MIT; confirm and record in docs/DEPENDENCIES.md). Done when the licence is recorded or the item is DEFERRED.
2. Word timings to phoneme to viseme timeline with the own mapping table. Done when a test on a fixture word list produces the expected viseme sequence.
3. Export (JSON and a common text format) and help page; the export is licence-neutral data, no game-engine SDK.

## Binding
planning/replan/1.8.10-common-rules.md, rules 7, 10.

## Manager decisions
- Permissive licences only; anything restricted goes to DEFERRED-FEATURES.md.

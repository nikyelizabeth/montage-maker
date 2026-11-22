# Task

Status: queued
Model: sonnet
Id: Foley-record
Release: 1.8.9
Lane: A
Size: medium
Owns: src/shared/music/ (Foley take glue), src/main/ (session glue), src/renderer/src/components/, test/, docs/help/
Must-not-touch: stable checkout/data, runner scripts; no second recorder
Tests: npm run typecheck; Foley record tests; recording safety tests; npm test; npm run build
Depends: Foley-cues
Output: validated SHA(s), planning/reports/Foley-record.md

## Goal
Record Foley against picture with the existing punch/loop capture and take stacks; preserve alternatives and source identities; placing the chosen take is one undoable edit on the Effects route. Recording-loss risk: sonnet. Journey: J4.

## Checkpoints
1. Confirm ADR-loop machinery is reusable for Foley cues. Done when listed.
2. Record several takes per Foley cue; choose one; place on Effects route. Done when generated fixture shows takes kept, chosen take placed at the expected sample/frame, undo restores, recovery after a kill restores durable takes (reusing ADR-recovery tests).
3. Real harness run + screenshot + help page. Done when quoted.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: Foley-record ... (Claude)`.

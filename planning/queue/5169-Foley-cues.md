# Task

Status: queued
Model: haiku
Id: Foley-cues
Release: 1.8.9
Lane: A
Size: medium
Owns: src/shared/music/ (cue kind additions), src/renderer/src/components/ (cue list Foley filter), test/, docs/help/
Must-not-touch: stable checkout/data, runner scripts; no separate recorder
Tests: npm run typecheck; cue/Foley tests; npm test; npm run build
Depends: ADR-sync
Output: validated SHA(s), planning/reports/Foley-cues.md

## Goal
Foley event selection/preparation on the shared cue list and markers: Foley kind with prop/surface notes, track input assignment, naming and routing to the Effects route. Distinguish dialogue/Foley metadata without a second list. Journey: J4.

## Checkpoints
1. Audit cue kinds and input assignment/routing helpers. Done when listed.
2. Add Foley kind/metadata + "prepare track" (input, name, Effects route via `setDmeRole`) as one undoable operation. Done when tests show prepared tracks, undo, save/reopen and old-project load unchanged.
3. Help page + real screenshot. Done when shipped.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: Foley-cues ... (Claude)`.

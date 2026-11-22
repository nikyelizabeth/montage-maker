# Task

Status: queued
Model: sonnet
Id: DME-map
Release: 1.8.9
Lane: A
Size: medium
Owns: src/shared/music/dmeRoles.ts (additive), src/renderer/src/components/music/ (route override UI), test/, docs/help/
Must-not-touch: stable checkout/data, runner scripts; no duplicate mixer/renderer
Tests: npm run typecheck; dmeRoles tests; npm test; npm run build
Depends: cue-sheet-export
Output: validated SHA(s), planning/reports/DME-map.md

## Goal
Reuse the existing MX-10 buses and Combined automatic mapping (`dmeRoleOf`, `groupByDmeRole`); add only delivery validation, explicit route overrides, and warnings for ambiguous/unassigned tracks. Journey: J4.

## Checkpoints
1. Audit current role assignment reasons (tag/folder/name/combinedVideo/default). Done when gaps listed.
2. Validation: report tracks defaulting without an explicit role; overrides stored through `setDmeRole`. Done when tests cover ambiguous, unassigned, override and old-project cases; stereo/video-only behaviour unchanged.
3. Help page + screenshot. Done when shipped.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: DME-map ... (Claude)`.

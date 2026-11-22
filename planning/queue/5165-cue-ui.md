# Task

Status: queued
Model: sonnet
Id: cue-ui
Release: 1.8.9
Lane: A
Size: medium
Owns: src/renderer/src/components/ (cue list panel files), src/shared/commands.ts + panelRegistry.ts (registrations), src/shared/i18nCatalogue.ts, test/, docs/help/, planning/app/checks/post-cues.mjs
Must-not-touch: stable checkout/data, runner scripts, unrelated modules
Tests: npm run typecheck; cue UI/command tests; harness check post-cues.mjs via planning/hw.ps1; npm test; npm run build
Depends: cue-model
Output: validated SHA(s), planning/reports/cue-ui.md

## Goal
Searchable cue list and picture-linked cue navigation using shared tables/Inspector/commands (registered for Ctrl K). Selecting a cue never starts recording. Quick/Standard/Pro retain all cue data. Journey: J4.

## Checkpoints
1. Platform fit note (Reuses / Registers / Specialised / Tests) and priority tier per control. Done when written in the report.
2. Implement panel, search/filter, add/edit/delete/undo, seek-to-cue. Done when the real harness selects two cues, seeks the correct picture frames, edits+undoes a cue, saves/reopens, and keyboard/list/screen-reader access works.
3. Help page + COVERAGE + F1 context help + real screenshots in all themes (inspected, paths quoted). Done when shipped.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: cue-ui ... (Claude)`.

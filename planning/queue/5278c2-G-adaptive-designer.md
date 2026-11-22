# Task

Status: queued
Model: sonnet
Id: G-adaptive-designer
Release: 1.8.11e
Lane: A
Size: medium
Owns: src/renderer/src/ adaptive designer panel (state graph + transition table); src/shared/ commands registration; test/ designer tests; docs/help/audio/adaptive-music.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; shared timeline primitives
Tests: npm run typecheck; new test/adaptiveDesigner*.test.ts; npm test + build before last commit
Depends: G-adaptive-model
Output: commit SHA(s) + planning/reports/G-adaptive-designer.md

## Goal
Designer UI: state graph, per-state clip/stem assignment, transition table (rule, crossfade, stinger), parameter list. Editing is undoable, keyboard-operable, registered in Ctrl K with priority tiers (Primary: states + transitions; Advanced: curves/markers). Built on shared components; studio variation justified in the report. Addendum row: G3 interactive soundtrack designer (UI).

## Numbered checkpoints
1. Audit (shared).
2. Designer. Done when: create/rename/delete states and transitions with undo names; invalid graph shown inline with fix hints; layout works at 100/150/200 % and all themes (screenshots in every theme); data unchanged by Quick/Standard/Pro.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

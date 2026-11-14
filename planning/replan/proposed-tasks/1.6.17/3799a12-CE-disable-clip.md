# Task

Status: proposed
Model: sonnet
Id: CE-disable-clip
Release: 1.6.17
Lane: A
Size: small
Depends: CE-audit-design
Owns: src/shared/montage (model.ts optional `disabled`, edit.ts), src/main/render.ts (skip disabled), src/renderer/src/components (TimelineView.tsx, ClipInspector.tsx), test/, docs/help
Must-not-touch: native/
Tests: npm run typecheck; test/disableClip.test.ts (new); preview vs export compare; full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Disable clip (V): the clip stays in the timeline (dimmed, hatched) but is not shown in preview, not played, not exported; it keeps its duration (no ripple) and its place for later re-enable.

## Checkpoints
1. Pure: optional `disabled`; disabled clips behave as black filler for picture and silent for sound; edit index and trims still see them. Done when tests prove export frame == preview frame (filler) and old projects unchanged.
2. Op `clip.disable` for selection, shortcut V, Ctrl K, clip context menu, visual state in every theme (not colour alone). Done when screenshots in 3 themes are inspected and help is written.

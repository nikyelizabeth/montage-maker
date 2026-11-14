# Task

Status: proposed
Model: opus
Agents: claude-opus
Id: CE-jl-cuts
Release: 1.6.17
Lane: A
Size: large
Major: yes
Depends: CE-trim-core
Owns: src/shared/montage (model.ts optional fields, jl.ts new), src/main/render.ts (audio edge offsets only), src/renderer/src/components (TimelineView.tsx), test/, docs/help
Must-not-touch: native/ (preview mix must use the existing path; if native work is needed, split a follow-up)
Tests: npm run typecheck; test/jl.test.ts (new); preview vs export audio null/compare test; full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
One-click J and L cuts (split edits): a clip's audio starts earlier than (J) or ends later than (L) its picture. The audio edge offsets are optional per clip; picture and audio stay linked unless unlinked; preview and export mix identical (including Combined's existing clock/mix path); no audio service for video-only projects.

## Checkpoints
1. Audit: `muteAudio`, gain, fades and how clip audio is placed in preview/export (src/main/render.ts, audioGraph). Done when the design says where offsets enter and how fades/crossfades behave at an extended edge.
2. Model fields `audioIn`/`audioOut` (seconds, clamped to source handles), ops `jl.set`, `jl.clear`, old-build-ignores, migration test. Done when export mix equals preview in a fixture (quote the compare).
3. One-click commands (Shift+J / Shift+L on the edit point or selected clip, drag audio edge on the clip), accessible exact values in the inspector, help + screenshots. Done when undo is one step.

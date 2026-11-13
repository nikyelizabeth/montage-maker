# Task

Status: queued
Model: sonnet
Id: VAR-design-model
Release: 1.8.4
Lane: A
Size: medium
Depends: PQ8-refresh-1.8.4
Owns: docs/spec/linked-variations.md (new), docs/MAP.md only if regenerated
Must-not-touch: stable checkout/data, src/ product code
Tests: none (design); doc lint if present
Output: spec path + commit sha

## Goal
Write the written design of linked variations (PF2-7) and get ONE senior-engineer review (new project-format surface, per CLAUDE.md). Cover: overlay model (what a variation stores: canvas/aspect, selected clip subset, per-item inherit/override flags, own text/captions/lyrics/graphics slots, own audio mix choice, own export preset reference); the resolver (master + overlay -> effective project) used by preview AND export; sources shared by reference (never copied); propagation rules; conflict definition (master changed an item the variation overrode); stable item identity across edits (clip ids must survive trim/move/ripple); storage as additive optional fields in the encrypted project file; operation/undo; protected/hidden/decoy behaviour; hooks (not features) for smart reframe provider, short-form highlight selection, language versions (text/audio/caption swap slots, change tracking) and 3D/effects later.

## Numbered checkpoints
1. Audit and draft. Done when docs/spec/linked-variations.md lists each existing module reused (storage.ts snapshots, history.ts, montage/model.ts, exportFormats.ts, commands.ts) with a "reuse / extend / new" verdict and states acceptance for tasks 4968-4978.
2. senior-engineer review (once, brief with goal, files, question: is overlay-with-flags + shared resolver safe vs project format/migration/encryption?). Done when verdict + accepted changes are recorded in the spec and deferred risks in HANDOFF "Unresolved issues".
3. Commit. Done when spec committed, no code changed.

## Manager decisions
Overlay not copy; additive optional fields only (no production migration); one resolver for preview/export; interfaces for reframe/short-form/language only.

## Binding acceptance and execution
See 00-overview.md binding block. Preservation: PF2-7 text copied in the overview scope.
Commit rule: commit on develop as "1.8.4 Variations: VAR-design-model ... (Claude)"; update STATE before commit/stop.

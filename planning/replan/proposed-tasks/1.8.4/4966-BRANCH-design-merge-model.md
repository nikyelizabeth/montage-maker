# Task

Status: queued
Model: sonnet
Id: BRANCH-design-merge-model
Release: 1.8.4
Lane: A
Size: medium
Depends: VAR-design-model
Owns: docs/spec/project-branching.md (new)
Must-not-touch: stable checkout/data, src/ product code
Tests: none (design)
Output: spec path + commit sha

## Goal
Owner 2026-11-11 19:24 (ADDENDUM-OWNER-DAW-EXTRAS): design project branching. Branch = named alternative (mix / arrangement / instrument choice) of the whole project, no media duplication, switch, A/B compare, history, merge selected changes per track / per clip / per mix setting with a clear conflict view, encrypted like the project, undoable. Define: branch storage on the existing sealed snapshot mechanism (storage.ts snapshotProject/restoreProjectSnapshot) vs per-item delta; item identity and three-way merge (base = branch point); merge units (track, clip, mix setting, instrument choice, plugin chain) and their dependencies (clip needs its track/source); conflict kinds and shared conflict-view data model reused by variations (4972); A/B compare contract (what plays/exports from each side); backup before merge; lock mid-merge leaves project unchanged; interaction with variations (branch of a project that has variations; variations follow the active branch or are branch-scoped: pick the safest) and with undo.

## Numbered checkpoints
1. Audit and draft. Done when docs/spec/project-branching.md has the merge model, storage choice with size estimate for a 200-clip project, and failure/rollback table.
2. senior-engineer review of the merge model (once). Done when verdict + accepted findings are recorded, deferred risks in HANDOFF.
3. Commit. Done when spec committed, build tasks 4980-4984 acceptance updated if the review changed them.

## Manager decisions
Reuse snapshots; per-item three-way merge; no automatic overwrite; whole-project undo step for a merge; branches never copy media.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit on develop as "1.8.4 Variations: BRANCH-design-merge-model ... (Claude)"; update STATE before commit/stop.

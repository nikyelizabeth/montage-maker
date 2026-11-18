## STATE (updated 2026-11-18T14:07:00Z by Codex)
Last commit: 31ebb76bd compound operations and graph validation
Done: Verified typecheck, all 6 compound tests and full npm test (5927 pass, 0 fail, 10 skipped); retained visible-window trim; updated the combined follow-up and recorded the closeout
Next action: Stop this task. Runner handles 4848b-TL-compound-render-ui after its dependencies are done.
Failing: none
Files in progress (uncommitted): none after this closeout commit

# Task

Status: done
Model: sonnet
Id: 4848-TL-compound-ops-followup
Release: 1.8.1
Lane: A
Size: medium
Depends: none
Owns: src/shared/montage/model.ts, src/shared/oplayer/, test/ compound graph and undo fixtures

## Goal
Finish everything the report planning/reports/4848-TL-compound-ops.md lists as deferred, not started, follow-up, needs owner or untested (report Result: partial). Created automatically by the runner after the original task stopped making progress.

## Standing decision rule (owner 2026-11-07, final)
Do NOT stop with needs owner for design choices: pick the safest in-scope option (CURRENT-RULES Decisions), record it as a Codex decision and continue. Replace manual/hardware checks with automated checks where possible; label the rest hardware unverified (not a blocker). Only a purchase, licence, legal or credential item may be skipped: add a planning/roadmap/DEFERRED-FEATURES.md row for it. If more remains when you finish, write the next follow-up queue file yourself (see CURRENT-RULES) and set Status: done.

## Source report
# 4848-TL-compound-ops

Agent: codex
Result: partial

## Journey status (J4 timeline editing)
Compound clips are possible as validated, undoable ops only. There is no UI, and Preview/export do not yet draw a compound clip's children, so the ops are NOT exposed to users (dark). Not a finished stage.

## What (cp1 audit, cp2 implementation)
- Audit: `Clip.sequenceRef` and `Project.sequences` came from 4846. `relayout` packs lane clips back to back, so a group is a run of adjacent clips in one lane; the children keep their offsets from the group start.
- `src/shared/oplayer/compound.ts` (new): `groupClips` / `ungroupClip` plus refusals, and `compoundProblem`, an iterative graph check run before any traversal. It refuses self and mutual cycles, a reference to the primary sequence, missing or malformed sequences, nesting deeper than 16, and work over 200,000 clips.
- `defs.ts`: ops `compound.group` (scene, panel, clips) and `compound.ungroup` (scene, panel, clip). The host is an ordinary clip (`sourceId: null`, `sequenceRef`), so the existing `clip.move`, `clip.trim`, `clip.duplicate` and effects act on the whole. The hidden sequence is marked `compound: true` and is dropped when the last clip using it is ungrouped. Ids stay unique when a copy is ungrouped.
- Grouping or ungrouping a project that already has a damaged reference graph is refused (`Fix the project first`).

## Commit
31ebb76bd

## Tests (real output)
- `npm run typecheck`: clean.
- `test/compound.test.ts`: 6 pass / 0 fail. Covers group, move, trim, whole-effect and ungroup with child content hashes equal; patch-inverse undo of group and ungroup; copies; refusals; cycle/missing/malformed/depth; save/reopen.
- Full `npm test`: 5937 tests, 5927 pass, 0 fail, 10 skipped. `npm run build`: ok. `npm run docs:map`: regenerated MAP.

## Not done (needs follow-up)
1. Renderer: Preview and export (`src/main/render.ts`, preview engine) must play a compound clip by rendering its sequence (pre-rendered cached segment, protected-media rules). Until then it would render as a black filler. These paths are outside this task's Owns.
2. UI: timeline commands "Group / Ungroup", right-click menu, breadcrumb to edit inside, registry ids and exposed-commands entry (not added; the op names are not in `docs/automation/exposed-commands.json`).
3. Help page, COVERAGE entry, tutorial, harness screenshots, and Preview-vs-export comparison.
4. Whole-block trim does not time-stretch the children; it changes the visible window only.

Manager: delete: none.


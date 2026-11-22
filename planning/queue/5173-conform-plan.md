# Task

Status: queued
Model: sonnet
Id: conform-plan
Release: 1.8.9
Lane: A
Size: medium
Owns: src/shared/music/ or src/shared/montage/ (dialogue conform planner), src/renderer/src/components/ (review table), test/, docs/help/
Must-not-touch: stable checkout/data, runner scripts; src/shared/montage/conform.ts frame-rate conform behaviour unchanged
Tests: npm run typecheck; new conform-plan tests; npm test; npm run build
Depends: SFX-place
Output: validated SHA(s), planning/reports/conform-plan.md

## Goal
Dialogue conform after picture changes: reuse the pro-ingest picture-change mapping and operation relationships to PREVIEW how cues/dialogue move. Report unchanged / moved / trimmed / deleted / ambiguous cues and conflicts; never infer an unsafe match. Journey: J4.

## Checkpoints
1. Audit picture-change mapping data (old->new timeline) and what dialogue/cue clips reference. Done when listed; if no mapping exists, record the missing prerequisite as a named follow-up before this task proceeds.
2. Pure planner (old picture map + cues -> plan). Done when fixtures cover trim, move, delete, split, ripple and ambiguous overlaps with exact expected frames; nothing applied.
3. Review table UI with keyboard access, help page, screenshot. Done when shipped.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: conform-plan ... (Claude)`.

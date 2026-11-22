# Task

Status: queued
Id: 4942-CA-podcast-camera-export
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/multicam (existing active-speaker suggestions, read only), src/shared/oplayer (review and manual correction operations), src/main/ audio-only and video export jobs (existing job queue), src/renderer/ review UI (existing components), test/ podcast camera export tests (new test/podcastCameraExport.test.ts), docs/help/ (podcast page), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, recording guards, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/podcastCameraExport.test.ts; full npm test twice (report flaky), npm run build and the two-speaker end-to-end fixture before the last commit
Depends: 4941-CA-podcast-levels-chapters
Output: validated commit SHA(s), actual test output, two-speaker fixture output, report planning/reports/4942-CA-podcast-camera-export.md
Coverage: NF-8 (inventory row: two-speaker end-to-end recording, level, camera, text, chapter and export fixture)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492021-CA-podcast-camera-export.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Reuse finished multicam active-speaker suggestions with review/manual corrections, then audio-only/video outputs through existing jobs. Keep recording safeguards and encrypted transcripts.

## Numbered checkpoints
1. Audit: read the multicam active-speaker suggestions and the export job queue; narrow Owns; confirm the recording guards are untouched. Done when the reused suggestion and job APIs are named.
2. Implement review and manual correction of speaker camera switches, then audio-only and video outputs through the existing jobs. Done when the two-speaker end-to-end fixture (recording, levels, camera, text, chapters, export) passes and transcripts stay encrypted.
3. Verify, document, commit: Preview and export parity for the camera switch (frame comparison with pixel difference reported); typecheck, targeted tests, full suite twice and build before the last commit; commit `1.8.3 podcast: 4942-CA-podcast-camera-export ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

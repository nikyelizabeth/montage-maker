# Task

Status: queued
Id: 4940-CA-podcast-preset
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/ podcast workspace preset (template data via K11 format), src/renderer/ podcast preset entry in the Home gallery, test/ podcast preset tests (new test/podcastPreset.test.ts), docs/help/ (podcast page), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership; no new capture engine or protocol
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/podcastPreset.test.ts; full npm test and npm run build before the last commit
Depends: 4933-CA-template-gallery, 4938-CA-text-cut-operations
Output: validated commit SHA(s), actual test output, UI screenshot, report planning/reports/4940-CA-podcast-preset.md
Coverage: NF-8 (inventory row, podcast interview mode)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492019-CA-podcast-preset.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Two-speaker workspace/template using existing recording/track/camera guards and shared layouts; no new capture engine or protocol.

## Numbered checkpoints
1. Audit: read the recording, track and camera guards and the shared layouts; narrow Owns. Done when the reused guards are named and no capture code is added.
2. Implement the two-speaker preset as a template using the K11 format. Done when a fixture creates a two-speaker project with two speaker tracks and the existing recording guards still apply.
3. Verify, document, commit: in-app check of the preset with one screenshot; typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 podcast: 4940-CA-podcast-preset ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

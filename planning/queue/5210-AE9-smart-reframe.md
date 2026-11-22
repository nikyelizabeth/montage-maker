# Task

Status: queued
Id: AE9-smart-reframe
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: large
Owns: src/main/enhance/, src/shared/montage/, src/renderer/src/components/ (reframe controls only), test/reframe*.test.ts (new), docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, project file format except the reframe keyframe track
Tests: npm run typecheck; test/reframe*.test.ts (new); test/edit.test.ts; full npm test and npm run build before the release's last commit
Depends: AI-SR-super-resolution-foundation, FaceTracking-yunet
Output: validated commit SHA(s), test output, reframe preview screenshots

## Goal
Smart reframe (AE-9): subject tracking to crop a 16:9 source into vertical or square panels; the crop is a keyframed, editable track; suggestions only, the user accepts.

## Numbered checkpoints
1. Audit existing crop and keyframe code and the face tracker from 5209b (FaceTracking-yunet). Done when reused code is listed.
2. Subject track (YuNet detection plus own tracker, user-correctable) to a crop keyframe track. Done when a test with a moving synthetic subject keeps the subject inside the crop in at least a stated fraction of frames.
3. Preview and export use the same crop track; help page; screenshots inspected.

## Binding
planning/replan/1.8.10-common-rules.md, rules 3, 5, 6, 9. Face data is protected: encrypted cache only.

## Manager decisions
- Suggest-and-accept; the original framing is never overwritten.

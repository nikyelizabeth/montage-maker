# Task

Status: queued
Model: haiku
Id: L-change-tracking
Release: 1.8.11
Lane: A
Size: small
Owns: src/shared/ variation dependency/conflict logic; src/renderer/src/ conflict view; test/ revision fixtures; docs/help/video/language-updates.md
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; pure impact/conflict tests; stale-review harness
Depends: L-titles-graphics; L-captions
Output: commit SHA(s) + planning/reports/L-change-tracking.md

## Goal
Part A scope: use the revision/dependency graph to list languages and items needing an update after original title/graphics/caption/picture edits. Distinguish inherited propagation, intentional override, conflict and reviewed source revision; no silent translation or overwrite. Voice/mix inputs are added by 5277zc (extension, not a second implementation). Journey: J4 stage 7.

## Numbered checkpoints
1. Audit (shared).
2. Tracking. Done when: a matrix edits each source field, reorders/deletes source items and changes two languages concurrently: only affected items become stale; overrides survive; a review at revision N cannot clear N+1; undo/reopen exact; a no-op does not dirty all languages.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding). UI task: follow with a UIREVIEW.

# Task

Status: queued
Id: PQ4-help-onboarding
Release: 1.8.10
Lane: A
Agents: claude
Model: haiku
Size: medium
Owns: docs/help/ (AI, enhance, music pages), docs/help/COVERAGE.md, docs/journeys/, src/shared/onboarding* (text and steps only)
Must-not-touch: stable checkout/data, runner infrastructure, feature code (text and screenshots only)
Tests: npm run typecheck; the help-coverage check (npm run help:check or the covering test); npm run journeys
Depends: AI-routing-per-task, FaceTracking-yunet, AE12-enhance-export-integration, MS10-practice-mode, SW9-quick-actions, SF17-ai-dubbing
Output: validated commit SHA, coverage table, journey results, screenshot paths

## Goal
PQ-4 and HD-1/HD-2: this release's onboarding steps and help pages; a truthful tutorial for each newly possible journey stage. Covers the features built in 1.8.10 that have no page yet.

## Numbered checkpoints
1. Check docs/help/COVERAGE.md for each 1.8.10 feature. Done when the missing pages are listed.
2. Write the missing pages and any onboarding text; replace the screenshots with real harness shots (`npm run help:shot`). Done when each page is inspected against its screenshot.
3. Regenerate offline help and the MAP; run `npm run journeys`; commit.

## Binding
planning/replan/1.8.10-common-rules.md, rule 10. Help text stays out of the way (no long hint lines in the UI).

## Manager decisions
- Help is truthful: no claims beyond what the feature does in this build.

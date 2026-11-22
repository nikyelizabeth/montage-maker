# Task

Status: queued
Model: sonnet
Id: prep-1.8.11d
Release: 1.8.11d
Lane: A
Size: small
Owns: package.json; package-lock.json; docs/ notes/support/downgrade/help; artifact metadata through existing tooling
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; prep checks; full npm test + build before the last commit; isolated upgrade/rollback
Depends: QA-1.8.11d Result: done, no critical/high
Output: commit SHA(s) + planning/reports/prep-1.8.11d.md

## Goal
Prepare G2 artifacts via the existing process; the MANAGER sets the runner version (no free semver slot); verify no tag/release/draft collision and RELEASE-MAP numbering, record the version. Notes lead with engine profiles and dialogue journeys, platform limits, deferrals (lip-sync).

## Numbered checkpoints
1. Audit (shared).
2. Prep. Done when: latest QA done and not invalidated; help/notes/notices complete; isolated upgrade/rollback safe; manager-set version recorded; no hand publishing.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

# Task

Status: queued
Model: sonnet
Id: prep-1.8.11c
Release: 1.8.11c
Lane: A
Size: small
Owns: package.json; package-lock.json; docs/ notes/support/downgrade/help; artifact metadata through existing tooling
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; prep checks; full npm test + build before the last commit; isolated upgrade/rollback
Depends: QA-1.8.11c Result: done, no critical/high
Output: commit SHA(s) + planning/reports/prep-1.8.11c.md

## Goal
Prepare G1 artifacts via the existing process. No free semver slot: the MANAGER sets the runner version at prep; verify no tag/release/draft collision and RELEASE-MAP numbering, record the chosen version. Notes lead with the game-asset journey, platform limits, deferrals (native sustain loop).

## Numbered checkpoints
1. Audit (shared).
2. Prep. Done when: latest QA done and not invalidated; help/demo/notes/notices complete; isolated upgrade/rollback safe; manager-set version recorded; no hand publishing.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/game-audio/SHARED-ACCEPTANCE.md in full (binding).

# Task

Status: queued
Model: sonnet
Id: prep-1.8.11b
Release: 1.8.11b
Lane: A
Size: small
Owns: package.json; package-lock.json; docs/ notes/support/downgrade/help; artifact metadata through existing tooling
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules
Tests: npm run typecheck; prep checks; full npm test + build before the last commit; isolated upgrade/rollback
Depends: QA-1.8.11b Result: done, no critical/high
Output: commit SHA(s) + planning/reports/prep-1.8.11b.md

## Goal
Prepare part B artifacts via the existing process. 1.8.11b has no free semver slot (precedent 1.8.4b): the MANAGER sets the runner version at prep; verify no tag/release/draft collision and the RELEASE-MAP numbering, and record the chosen version in the report. Notes lead with language voice/mix/RTL journeys, platform/signing limits, deferrals.

## Numbered checkpoints
1. Audit (shared).
2. Prep. Done when: latest QA done and not invalidated; help/demo/notes/notices complete; isolated upgrade/rollback safe; checksums match QA; manager-set version recorded; no hand publishing.
3. Verify and commit (shared).

## Shared acceptance
Read planning/replan/1.8.11/SHARED-ACCEPTANCE.md in full (binding).

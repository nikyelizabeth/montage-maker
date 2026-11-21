# Task: 1.8.7 slice D - release preparation (M87-prep-D)

Status: queued
Model: sonnet
Id: M87-prep-D
Release: 1.8.7
Lane: A
Size: small
Depends: M87-QA-D
Owns: package.json/version metadata, release notes, docs/DEPENDENCIES.md, notices, packaging config; never runner/release scripts
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; npm test; npm run build
Output: commit sha(s), prep report with notices, SBOM and artifact manifests

Preservation: PQ, CL, RH. Binding acceptance: planning/roadmap/drafts/1.8.7/508063-prep-D.md lines 16-37 and 00-overview.md lines 31-41 and 47-65.

## Goal and acceptance
Read the latest QA result and require Result: done with no critical or high. Prepare release notes, notices, SBOM, platform artifact manifests, install, upgrade and rollback evidence, and downgrade instructions. No dependency major updates and no default codec changes. Done when the version is checked against tags, releases and drafts, three-platform artifact results are recorded, and any blocker stops prep and sends work to fix tasks before a fresh QA.

Journey: J1, J3, J4 (infrastructure).

## Numbered checkpoints
1. Check the QA result and the version against tags, releases and drafts. Record the version and any blocker.
2. Write notices, SBOM, release notes and rollback evidence; commit `1.8.7 music: M87-prep-D ... (Claude)`. Update STATE first.

## Manager decisions
- Held in queue-hold as a gate file; the runner or planner promotes it.
- Never change default codec or export defaults; never publish by hand.

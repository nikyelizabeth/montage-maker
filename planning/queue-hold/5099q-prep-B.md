# Task: 1.8.7 slice B - release preparation (M87-prep-B)

Status: queued
Model: sonnet
Id: M87-prep-B
Release: 1.8.7
Lane: A
Size: small
Depends: M87-QA-B
Owns: package.json/version metadata, release notes, docs/DEPENDENCIES.md, notices, packaging config; never runner/release scripts
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; npm test; npm run build; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts
Output: commit sha(s), prep report with notices, SBOM and artifact manifests

Preservation: PQ, CL, RH. Binding acceptance: planning/roadmap/drafts/1.8.7/508034-prep-B.md lines 16-37 and 00-overview.md lines 31-41 and 47-65.

## Goal and acceptance
Read the latest QA report and require Result: done with no critical or high open. Prepare accurate release notes, notices and SBOM, platform artifact manifests, install, upgrade and rollback evidence, and downgrade instructions. No dependency major updates and no default codec changes. Done when the version has been checked against current tags, releases and drafts, the three-platform artifact results are recorded, and blockers stop prep and send work back to fix tasks before a fresh QA.

Journey: J1 (infrastructure); preserves every passing journey.

## Numbered checkpoints
1. Check the QA report result and the version against tags, releases and drafts. Done when the version and any blocker are recorded.
2. Write notices, SBOM, release notes and rollback evidence. Done when the files exist and the checks print output.
3. Commit `1.8.7 music: M87-prep-B ... (Claude)`. Update STATE first.

## Manager decisions
- Held in queue-hold as a gate file; the runner or planner promotes it.
- Never change the default codec or export defaults; never bump a dependency major here.
- Never publish by hand.

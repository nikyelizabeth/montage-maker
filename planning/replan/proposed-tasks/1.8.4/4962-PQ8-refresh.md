# Task

Status: queued
Model: haiku
Id: PQ8-refresh-1.8.4
Release: 1.8.4
Lane: A
Size: small
Depends: none (first task of 1.8.4)
Owns: package.json, package-lock.json, docs/DEPENDENCIES.md
Must-not-touch: stable checkout/data, src/ product code, native/
Tests: typecheck, npm audit --omit=dev, full npm test + build once
Output: commit sha

## Goal
Dependency refresh first (PQ-8, MT-6): patch/minor updates within current majors only, `npm audit --omit=dev`, record new/changed licences in docs/DEPENDENCIES.md, check Electron/Node/JUCE/FFmpeg support status and write a major-upgrade follow-up only if a current major is near end of support (record in report). Commit package-lock.json.

## Numbered checkpoints
1. Update within majors. Done when `npm outdated` shows no in-major updates left or each skipped one has a reason; typecheck passes.
2. Audit + licences. Done when `npm audit --omit=dev` output is quoted, DEPENDENCIES.md lists every changed licence (proprietary-safe policy).
3. Full tests + build. Done when full `npm test` and `npm run build` pass (quote counts), then commit.

## Binding acceptance and execution
See 00-overview.md binding block. Preservation: new task (PF2-7 hygiene), no old feature.
Commit rule: after tests pass commit on develop as "1.8.4 Variations: PQ8-refresh-1.8.4 ... (Claude)"; update STATE before commit/stop.

# Task

Status: proposed
Model: haiku
Id: CE-PQ8-refresh
Release: 1.6.17
Lane: A
Size: small
Depends: R-release-1.6.16
Owns: package.json, package-lock.json, docs/DEPENDENCIES.md
Must-not-touch: native/third_party, stable checkout/data
Tests: npm run typecheck; npm run audit:release; full npm test; npm run build
Common: COMMON.md

## Goal
First task of every release (PQ-8): refresh dependencies within current majors, `npm audit --omit=dev`, record new/changed licences.

## Checkpoints
1. `npm outdated` + `npm audit --omit=dev`; apply patch/minor updates only. Done when package-lock.json is committed and docs/DEPENDENCIES.md lists every changed licence.
2. Full npm test + build green; quote counts. Done when output is in the report.

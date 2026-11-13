# Task

Status: queued
Model: sonnet
Id: PQ8-refresh-1.8.4b
Release: 1.8.4b
Lane: A
Size: small
Depends: R-release for the release before this one (1.8.4) published
Owns: package.json, package-lock.json, docs/DEPENDENCIES.md, planning/reports/PQ8-refresh-1.8.4b.md
Must-not-touch: stable checkout/data, src/ (no code changes), planning/queue runner files
Tests: npm audit --omit=dev; typecheck; full npm test + npm run build once
Output: commit sha, report

## Goal
First task of every release (PQ-8): refresh dependencies within current majors only, record every new/changed licence in docs/DEPENDENCIES.md, commit package-lock.json. No major upgrades, no new packages.

## Numbered checkpoints
1. Refresh. Done when `npm outdated` is reviewed, patch/minor updates applied within current majors, `npm audit --omit=dev` output quoted.
2. Licences. Done when changed packages' licences are in docs/DEPENDENCIES.md (permissive only; any GPL/AGPL = revert that package).
3. Verify. Done when full `npm test` and `npm run build` pass with real counts quoted.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: PQ8-refresh-1.8.4b ... (Claude)"; update STATE before commit/stop.

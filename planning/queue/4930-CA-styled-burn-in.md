# Task

Status: queued
Id: 4930-CA-styled-burn-in
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/main/render.ts (caption burn-in call only), src/shared/ social output presets (existing aspect and safe-zone data), matching test/, docs/help/ (captions page), docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test <burn-in fixture test, named in checkpoint 1>; full npm test and npm run build before the last commit
Depends: 4929-CA-T1-caption-styles, 4926-CA-T2-subtitle-io
Output: validated commit SHA(s), actual test output, report planning/reports/4930-CA-styled-burn-in.md
Coverage: ST-2 (inventory row, burned-in styled subtitles for social exports) and I04 (shared colour transforms)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492009-CA-styled-burn-in.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Expose styled burned-in captions for social outputs using the shared text/render pipeline and shared colour transforms; reuse existing aspect/safe-zone infrastructure.

## Numbered checkpoints
1. Audit: confirm the existing aspect and safe-zone data and the shared colour transforms (E03/E06 evidence); narrow Owns. Done when the reused modules are named and no second text or colour engine is planned.
2. Implement the burn-in option for social export presets through the existing render path. Done when a fixture shows the burned captions inside the safe zone for each preset and an old export preset is unchanged.
3. Verify, document, commit: Preview frame compared with the same frame of a real export; typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 captions: 4930-CA-styled-burn-in ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

# Task

Status: queued
Id: 4931-CA-title-presets
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/ shared preset browser registration, existing display-title code (A6), test/ title preset tests, docs/help/ (titles page), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test <existing A6 title tests plus new preset test, named in checkpoint 1>; full npm test and npm run build before the last commit
Depends: 4929-CA-T1-caption-styles
Output: validated commit SHA(s), actual test output, report planning/reports/4931-CA-title-presets.md
Coverage: CA-TITLE (inventory row CA-TITLE, NEW roadmap D11 title presets)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492010-CA-title-presets.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Register title presets in shared preset browser using existing display-title/text styles, same Inspector/undo names and preview/export data.

## Numbered checkpoints
1. Audit: read the A6 display-title code and the shared preset browser; narrow Owns. Done when the reused style data is named.
2. Implement presets as registry entries that reuse text styles; same Inspector and undo names. Done when a fixture applies each preset, undo restores the previous title, and Preview and export data match.
3. Verify, document, commit: typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 titles: 4931-CA-title-presets ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

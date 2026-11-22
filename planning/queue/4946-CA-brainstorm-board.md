# Task

Status: queued
Id: 4946-CA-brainstorm-board
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/renderer/ brainstorm board (same canvas component as 4945), src/shared/documents/ brainstorm node and link model, test/ brainstorm board tests (new test/brainstormBoard.test.ts), docs/help/ (boards page), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/brainstormBoard.test.ts; full npm test and npm run build before the last commit
Depends: 4945-CA-storyboard-board
Output: validated commit SHA(s), actual test output, UI screenshot, report planning/reports/4946-CA-brainstorm-board.md
Coverage: DO-8 (brainstorm board)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492024-CA-brainstorm-board.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Extend same canvas with sticky notes, mind-map branches, images and links, preserving source URL/date and originals.

## Numbered checkpoints
1. Audit: confirm the canvas component and node model from 4945; narrow Owns. Done when the new node kinds are listed and no second canvas is planned.
2. Implement sticky notes, mind-map branches, images and links on the shared canvas; links keep source URL and date. Done when fixtures cover link metadata retained, images copied (originals unchanged) and branch reorder with undo.
3. Verify, document, commit: in-app check with one screenshot; typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 boards: 4946-CA-brainstorm-board ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

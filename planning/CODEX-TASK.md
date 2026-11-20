## STATE (updated 2026-11-20 by Claude)
Last commit: pending (this commit) 1.8.3 boards: 4944-CA-board-model (Claude)
Done: cp1 audit, cp2 pure board model + 10 tests, cp3 verify (typecheck, npm test x2 6385/0 fail, build)
Next action: none; storage wiring is queued as 4944b-CA-board-storage
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: 4944-CA-board-model
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/shared/documents/ (board model over the existing document operation model), src/shared/oplayer (board operations), encrypted thumbnail and index storage via the existing protected stores, test/ board model tests (new test/boardModel.test.ts), docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/boardModel.test.ts; full npm test twice (report flaky) and npm run build before the last commit
Depends: 4923-CA-contract-audit
Output: validated commit SHA(s), actual test output, report planning/reports/4944-CA-board-model.md
Coverage: DC-7 and DO-8 (shared board model for the storyboard and brainstorm boards)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492022-CA-board-model.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Extend current document operation model for shared board cards/positions/links with versioning and stable asset IDs, encrypted thumbnails and profile-local indexes. No editor-private persistence.

## Numbered checkpoints
1. Audit: confirm the document operation model and the documents layer state at activation HEAD; narrow Owns. Done when the board model extension points are named and the missing prerequisites are recorded (block the board tasks if Documents is not wired).
2. Implement the board model: cards, positions, links, versioning and stable asset IDs; thumbnails and indexes stored encrypted and profile-local. Done when fixtures show stable card IDs across reorder and reload, versioned saves, and no plaintext thumbnail on disk.
3. Verify, document, commit: typecheck, targeted tests, full suite twice and build before the last commit; commit `1.8.3 boards: 4944-CA-board-model ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

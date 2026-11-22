# Task

Status: queued
Id: 4945-CA-storyboard-board
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: haiku
Size: small
Owns: exact allowlist narrowed at checkpoint 1: src/renderer/ document storyboard board (shared board canvas components), src/shared/oplayer (reorder operations), test/ storyboard board tests (new test/storyboardBoard.test.ts), docs/help/ (boards page), docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, the existing montage Storyboard (src/shared/storyboard.ts and Storyboard.tsx are NOT changed), queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/storyboardBoard.test.ts; full npm test and npm run build before the last commit
Depends: 4944-CA-board-model
Output: validated commit SHA(s), actual test output, UI screenshots, report planning/reports/4945-CA-storyboard-board.md
Coverage: DC-7 (storyboard board cards)
Source (binding, read first): planning/roadmap/drafts/1.8.3/492023-CA-storyboard-board.md (full Goal, numbered checkpoints, binding acceptance); docs/spec/ux-guidelines.md.

## Goal
Reuse shared board canvas for clip/image/note thumbnail cards, reorder/selection/keyboard accessible list and undo; distinguish existing montage Storyboard from document board.

## Numbered checkpoints
1. Audit: read the existing montage Storyboard to confirm it is a different feature; read the shared canvas components; narrow Owns. Done when the distinction is written in the report and the board reuses the shared canvas.
2. Implement the board view with cards from clips, images and notes, reorder, selection and a keyboard list alternative, undo. Done when fixtures cover reorder with undo and that the existing montage Storyboard output is unchanged.
3. Verify, document, commit: in-app check with one screenshot and a UI self-check against the board; typecheck, targeted tests, full suite and build before the last commit; commit `1.8.3 boards: 4945-CA-storyboard-board ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.

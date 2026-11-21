## STATE (updated 2026-11-20 by Claude)
Last commit: (this commit) 4944b-CA-board-storage
Done: cp1, cp2, cp3
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: 4944b-CA-board-storage
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: src/main/ board storage module (new), src/shared/documents/board.ts, test/ board storage tests (new test/boardStorage.test.ts), docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, project file format of existing studios, queue files other than this task
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/boardModel.test.ts test/boardStorage.test.ts; full npm test and npm run build before the last commit
Depends: 4944-CA-board-model
Output: validated commit SHA(s), actual test output, report planning/reports/4944b-CA-board-storage.md

## Goal
Persist boards through the existing protected stores: sealed thumbnails and profile-local sealed index, atomic versioned saves keeping the previous version. Boards 4945/4946 depend on it.

## Manager decisions (made by 4944)
- The pure model (src/shared/documents/board.ts) is done; storage is a separate bounded step because documents/model.ts is not wired to project persistence.
- Boards are stored as a profile-local sealed file next to the project's protected data, NOT inside the existing project format (no G-MIGRATE trigger); if that proves impossible, stop with a decision brief instead of changing the project format.

## Numbered checkpoints
1. Audit the existing protected store/atomic-write helpers and name the one to reuse. Done when named in the report.
2. Implement save/load (temp + rename, previous version kept, newer-format refusal via loadBoard), sealed thumbnail and index storage. Done when a test shows no plaintext thumbnail or index bytes on disk in a temp profile dir and a crash mid-save leaves the previous version loadable.
3. Verify, document, commit with full suite and build.

Commit rule: one commit per validated checkpoint on develop; no hand publish/push/tag.

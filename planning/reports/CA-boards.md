# CA-boards — document storyboard board + brainstorm board UI

Agent: Claude
Release: 1.8.3
Result: done

## What / why
Storyboard boards were model-only (4944/4944b). Boards already persist inside the project `documents` block (`block.boards`, `mind-map` kind, encrypted with a protected project), so no new storage path or IPC was needed. Added:
- **Layout field** `layout?: 'brainstorm' | 'storyboard'` on the board (optional extra field; older boards read as brainstorm; no format/version bump, no migration). `boardLayout`, `emptyStoryboard`, `retitleCard` in `src/shared/documents/board.ts`.
- **Two undoable ops** in `src/shared/documents/ops.ts`: `documents.mindMap.reorder` (permutation only, ids unchanged) and `documents.mindMap.retitleCard`.
- **`StoryboardBoardEditor.tsx`** (new): ordered shot strip, Add shot, Move earlier/later, Link/Unlink to next, Remove, Rename; shared `Button`/`TextField`. `DocumentsWorkspace` picks it by layout and gets a "New storyboard" button (header + empty state). `documentsEdits.ts`: `newStoryboardDocument`, `reorderMindMapCards`, `retitleMindMapCard`.
- The brainstorm board is the existing `MindMapEditor`, unchanged. Montage timeline `Storyboard.tsx` / `src/shared/storyboard.ts` untouched.

## Commits
Single commit on develop (sha in CODEX-LOG line).

## Tests (real output)
- `npm run typecheck`: clean.
- `test/boardStoryboardOps.test.ts` (new, 5 tests) + `boardModel.test.ts` + `documentScriptMathMaps.test.ts`: 24 pass, 0 fail.
- AGENT-PROMPT UI group (`qaUi`, `shortcutSnapshot`, `automation*`, `uiSecurity*`, + new test): 118 pass, 0 fail.
- Full `npm test`: tests 7124, pass 7112, fail 0 (before the one-line selected-card style fix; that change is covered by the harness re-run and the UI group above).
- `npm run build`: OK. `npm run docs:map` regenerated MAP.md (check was stale after new file).
- Harness `planning/app/checks/ca-boards.mjs`: ALL PASS 12 (menu row, create, three shots, reorder, link arrow, one undo, readable in mirage/light/hc, mind map still opens the brainstorm editor).
- Shots: `planning/app/shots/ca-boards-{strip,linked,mirage,light,hc,brainstorm}.png` (mockup self-check: no board mockup exists for this surface; viewed strip + linked shots, selected-card label contrast was low, fixed by using the `selected` style on a secondary Button).

## Deviations / Codex decisions
- No profile-local `boardStorage.ts` IPC wiring: boards live in the project block, so the profile-local file store is not on this path (kept for a later cross-project use; ledger "Board storage" row stays "shipped, unwired").
- No new registry command for "New storyboard" (button only; `documents.newMindMap` command stays). Adding a command touches the UI inventory, shortcut snapshot and exposed-commands review; deferred to avoid gate churn. Follow-up for the manager.
- No sealed thumbnails in the UI: cards are text shots; thumbnails need asset picking, not part of this cut.
- Cosmetic leftovers (not mine): the document tab/list labels a storyboard "Mind map" (kind label), and the tab chip text is dark on pink.
- UIREVIEW-CA-boards is required by the manager decisions; I did not queue it (CODEX-TASK has a Manager rule set; runner owns promotion).

## Not done
Script-to-rough-cut (deferred). Drag-to-reorder (buttons only). Storyboard kind label in document list.

# FIX-CA-boards-review

Agent: claude
Lane: A
Release: 1.8.3
Result: done (refuse-path shot MISSING, reason below)

Fixes M1-M3 from `planning/reports/UIREVIEW-CA-boards.md` (one FIX round).

## Changes
- **M1** `StoryboardBoardEditor.tsx`: the link line is derived from the document (`linkedToNext`), not stored. Link/unlink no longer write a transient message. Other transient messages ("Moved.", "Shot added.") are cleared on any board change that was not our own edit (undo/redo), so the line cannot contradict the strip.
- **M3** `DocumentsWorkspace.tsx`: `kindLabel` takes the board and reads **Storyboard** when `boardLayout(board) === 'storyboard'` (tree row and Name row). Storage kind stays `mind-map`.
- **M3** new command `documents.newStoryboard` ("New storyboard", View, needs `unlocked`) in `src/shared/commands.ts`, handler in `App.tsx` (opens Documents, creates the storyboard), listed in `menuItems.ts` beside its `documents.new*` siblings. Not added to `docs/automation/exposed-commands.json`, so it stays held from automation. Fixtures updated: `test/fixtures/shortcut-snapshot.json`, `test/fixtures/ui-feature-inventory.json` (via `npm run ui:inventory`). `docs/MAP.md` regenerated.
- **M2** harness `planning/app/checks/ca-boards.mjs`: empty strip, link -> undo status, protected project with the strip open.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation.test.ts test/uiSecurity.test.ts`: first run had 1 failure (shortcut snapshot lacked the new command); after updating the fixture, shortcutSnapshot + automation 25/25 pass.
- `test/uiReachability.test.ts test/ui/qaUi.test.ts test/uiSecurity.test.ts test/boardStoryboardOps.test.ts`: 35/35 pass, 0 fail (Ctrl K reachability of the new command included).
- `npm run build`: OK.
- Harness `planning/hw.ps1 check planning/app/checks/ca-boards.mjs`: `ALL PASS 19`.
- Full `npm test` not run in this FIX (small task; no CSS/token change).

## Screenshots (planning/app/shots/)
Re-shot: `ca-boards-{strip,linked,mirage,light,hc,brainstorm}.png`. New: `ca-boards-empty.png` (no shots yet, tree reads "Storyboard"), `ca-boards-link-undo.png` (link -> undo: no arrow, no link text), `ca-boards-protected.png` (banner "Protected project..." with the strip open). I Read empty and protected; both match the checks.

## Differences / decisions
| Item | Result |
|---|---|
| M1 stale link status | fixed; harness asserts status after undo and after link->undo |
| M2 empty | shot + assert |
| M2 protected | shot + assert (banner + strip) |
| M2 refuse/error | **MISSING**: every refusing op needs a stale id (missing-card, not-a-permutation, ...) that the UI cannot produce; a blank rename is not refused (shows "Untitled shot"). Refusals are covered in `test/boardStoryboardOps.test.ts`; the editor shows "Could not ..." for any refusal. |
| M3 label + command | fixed |
| `saveProject` returns `{ok:false}` in the harness | informational only; protection and banner are the asserted evidence |

Observation (not fixed, outside this task): in the protected shot the selected tree row and the active tab chip use dark text on a dim pink background in Mirage (low contrast). It is the shared `Button selected` style, not storyboard code. Candidate for the polish list.

Lows L10-L13 not done (optional per task). Themes shot: Mirage, Light, High contrast.

## Follow-up
Queued `planning/queue/2000b23b-UIREVIEW-CA-boards-fix.md` (re-review).

Manager: delete none.

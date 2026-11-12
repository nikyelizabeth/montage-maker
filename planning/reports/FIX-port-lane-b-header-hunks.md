# FIX-port-lane-b-header-hunks
Agent: claude
Result: done

## What
Ported lane B's hunks for `HeaderStudioBars.tsx`, `headerLayout.ts`, `test/headerLayout.test.ts` onto develop (merge-base 2c8f7400..lane-b): AI button `aria-label="Open AI"` / `title="AI"`, `HeaderUndoRedo` (runs `edit.undo`/`edit.redo` via the registry), undo beside the name on the Montage/Music/Workspace bars, `rightItems` Undo only on montage, `studioBarLayout` reserves `W.right.undo + gap`, and the lane B test rewrite (copied verbatim).

## Adaptations (develop code kept)
- Header.tsx (the only caller) is outside Owns and is not changed, so new props are optional: Montage/Music bars `undoLabel?/redoLabel?` render `HeaderUndoRedo` only when `undoLabel !== undefined`; Workspace bar `showUndo?` renders Undo unless `showUndo === false` (omitted = shown, as on develop today); `onUndo/onRedo` kept as optional, unused. When lane B's Header.tsx hunks apply, they pass the real values and this is identical in behaviour to lane B.
- Develop's registry-based Montage bar code (`centreTransport`, `exportCommand`) left as is; lane B's undo line is placed right after `{p.nameBlock}`.

## Deviation (Owns)
Two develop tests assert the pre-F9 behaviour and fail with the ported hunks (lane B's tree already has the AI one updated; the parity oracle only exists on develop). Minimal edits, outside Owns: `test/studioBarAi.test.ts` (aria-label `Open AI`, title `AI`, same as lane-b), `test/studioRegistry.test.ts` (oracle adds `n += W.right.undo + gap`).

## Tests
- `npm run typecheck`: clean.
- Full `npm test` (dot reporter): first run 3 failures (AI aria-label, studioRegistry parity, qaUi raw-controls 8 > 7); after collapsing the compat undo markup into `HeaderUndoRedo` and the two test edits, the rerun left 1 (AI title), fixed. Final targeted run of studioBarAi, studioRegistry, headerLayout, ui/qaUi: 33 pass / 0 fail. I did not re-run the whole suite after the last one-line title fix.

## Follow-ups
Header.tsx hunks (pass `undoLabel/redoLabel`, `showUndo`) arrive with lane B's merge.

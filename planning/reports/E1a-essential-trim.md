Task: E1a-essential-trim · Result: partial (code done and tested; in-app checks not run)

Changes:
- `src/shared/montage/ripple.ts` (new): `rippleRemove` (remove clips, close the gap: each affected scene shrinks to its longest lane via the existing `stretchScene` ripple, so later scenes, texts and overlays move back), `nudgeEdge` (frame trim of an end or start edge), `parseClipLength` (seconds, `75f`, `m:ss`).
- `src/shared/oplayer/defs.ts`: op `clip.rippleRemove` (destructive, review risk) for undo and the assistant.
- `src/renderer/src/store/clipEdits.ts`: `rippleDeleteSelected`, `nudgeSelectedEdge` (quick presses merge into one undo step), `setSelectedLength`.
- `src/renderer/src/components/TimelineView.tsx`: Shift+Delete = ripple delete; Left/Right = end edge ±1 frame (Shift ±10, Ctrl = start edge); clip right-click "Set length…" and "Ripple delete".
- `test/ripple.test.ts` (new, 8 tests); `test/assistantSuggest.test.ts`: destructive-op list gains `clip.rippleRemove`.
- `planning/queue/3098-prep-1.6.3.md`: release note added.

Existing and left unchanged: snapping (toggle, Alt bypass, playhead/clip/scene/marker targets), scene end-drag ripple/roll, S, Delete.

Commits: f2a553d Timeline: ripple delete, frame-accurate trim and snapping

Checks: typecheck clean. `test/ripple.test.ts` 8/8. Full suite: first run had 1 failure (the destructive-op list in assistantSuggest.test.ts, fixed; re-run of that file passes, all other files passed in that run). I did not re-run the whole suite a second time after the fix. `npm run build` OK.

Agent findings: none consulted.

Deviations / open questions:
- HANDOFF/CHECKLIST not updated (this is the first half of E1; TASK.md did not say the step completes).
- Snapping was already complete in `TimelineView.tsx`, so no snapping code was added; nudges are keyboard-driven and don't need it.
- A scene whose clips are all removed keeps its length (no content to close the gap to); non-card scenes are not deleted.
- Arrow keys now act on selected clips when the timeline has focus (previously unused there).

In-app checks: none run (not attempted in this unattended run).

Manual checks needed: on one project: select clips, Shift+Delete and confirm later scenes move back and one Undo restores; Left/Right/Shift+Left/Ctrl+Left nudges by frames (Undo is one step per burst); right-click "Set length…" with `2.5`, `75f`, `1:02.5`; confirm drag snapping still works with Alt bypass.

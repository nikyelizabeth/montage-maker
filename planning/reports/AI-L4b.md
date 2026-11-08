Task: AI-L4b · Result: partial (UI built and committed; in-app and real-model checks not done)

Changes:
- `src/shared/assistant/suggest.ts`: `subsetBatch(batch, keepIds)` (pure).
- `src/renderer/src/store/assistant.ts`: `ChatMessage.change`, `sendQuestion(..., mode)` routes Suggest/Edit to `suggestChanges`; `toggleOp`, `rejectChange`, `approveChange` (dry-runs the ticked subset again, then main token, one undo step), `undoChange` (project `undo()`, Library `undoLibraryOps()`); Edit confirmation once per session, reset on lock/sign-out/decoy.
- `src/renderer/src/components/AssistantPanel.tsx`: working mode switch, Edit confirm banner, `ChangeCard` (per-op checkboxes, per-op and overall risk badges, length before/after, Apply/Reject/Undo, error line). A saved Edit mode acts as Suggest until confirmed in this session.
- `src/renderer/src/App.tsx`: passes `ai.mode`; `onMode` saves settings immediately (main reads the mode per request).
- `src/renderer/src/styles.css`: card and badge styles.
- `test/assistantSuggest.test.ts`: +1 test (`subsetBatch`).
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`: L4b entries, next step is Q-L.

Commits: 28f9c1c AI: L4b: Suggest/Edit UI

Checks: `npm run typecheck` clean. `test/assistantSuggest.test.ts` 11/11. Full `npm test` and build not run (not a stage-end task).

Agent findings: none consulted.

Deviations / open questions:
- No settings switch for `ai.mode` existed, so the panel's mode buttons write `settings.ai.mode` through the normal settings save; no new IPC channel.
- Undo of a project change is the editor's normal undo, so it only reverts the proposal if it is still the latest edit (the button tooltip says so).

In-app checks: none run. No LLM model is installed or pinned (L1b pending), so "make scene 1 longer" with the real model was not checked, and no `ai-l4b-*.png` screenshots were taken.

Manual checks needed:
- Open the Assistant, switch to Suggest, then Edit (confirm banner appears once per session).
- With the model installed, ask "make scene 1 longer": a card should show with ticked ops and risk badges; untick one, Apply, then Undo.
- Check the layout of the card at the panel's 380 px width.

Task: AI-L3 · Result: done

Changes:
- `src/main/index.ts`: `Assistant` over `llama.start()`; channels `assistant:status|ask|cancel|clear`; `assistant.clear()` in the lock hook.
- `src/main/decoy.ts`: neutral replies for the four channels.
- `src/shared/ai.ts`: `AssistantStatus`, neutral constants. `src/preload/index.ts`: `window.api.assistant`.
- `src/renderer/src/store/assistant.ts` (new): in-memory conversation, digest from the Library snapshot, cleared on lock.
- `src/renderer/src/components/AssistantPanel.tsx` (new): dock panel; `TopBar.tsx` Assistant button; `App.tsx` wiring; `styles.css`.
- `test/decoy.test.ts`: neutral-reply asserts; channel cap 16 → 20.
- Docs: plan "Changes during build" (L3), HANDOFF (Completed, Verification log, next step), CHECKLIST.

Commits: 6025c58 AI: L3: assistant UI (Ask mode)

Checks: `npm run typecheck` clean. `test/assistant.test.ts` 11/11, `test/decoy.test.ts` 2/2. `npm run build` ok. Full `npm test` not run (not a stage-end row).

Agent findings: none consulted.

Deviations / open questions:
- No streaming (constrained JSON reply; "Thinking…" + Stop instead).
- Suggest/Edit shown but disabled until L4a/L4b.
- One editor dock also serves Library questions (Library is a view of the editor window).
- Gating: `capabilitiesFor().assistant` and `ai.assistant !== false`; no settings switch exists yet.
- Decoy channel allowance test cap raised 16 → 20 for the four neutral channels.

In-app checks:
- Fresh instance, not-installed state: pass (button shown, panel opens, Ask active, Suggest/Edit disabled, "Download assistant model…", input disabled). Screenshot `planning/app/shots/ai-l3-not-installed.png`, looked at by eye. Script `planning/app/checks/ai-l3-panel.js`.

Manual checks needed:
- Real answers (needs the model installed; L1b still pending).
- Protected-visibility banner, lock clearing the conversation, decoy session, restricted-profile gating, narrow-window layout.

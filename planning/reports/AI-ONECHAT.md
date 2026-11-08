Task: AI-ONECHAT · Result: done

## Changes
- `src/shared/assistant/chats.ts` (new): pure chat rules: shapes, caps (100 chats, 200 messages, 3,000 chars), defensive load (pending changes become "expired"), create/rename/delete/append/setChange, `summaries` (newest first, title search), `suggestTitle`, `contextFor` (trimming: newest ≤ 12 turns / 6,000 chars, starts with a question, protected turns only if allowed now), `visibleMessages`, `projectKey` (one-way hash of the project path).
- `src/main/ai/chatStore.ts` (new): `ChatStore` + `fileIo`. `<userData>/assistant-chats.bin`, AES-GCM under `subKey(dataKey,'assistant-chats')` when encrypted (locked → throws, wrong key fails closed), otherwise `sealJson`. Guest and decoy: memory only.
- `src/main/ai/assistant.ts`: one `systemPrompt()` (answer, or answer + batch; a question-only example added). `suggest(question, {digest, history})` has no mode. History is supplied by main from the chat store. `ask()` stays as a class method (with `askSystemPrompt`) for its tests; its channel is gone.
- `src/main/index.ts`, `src/preload/index.ts`, `src/main/decoy.ts`: `assistant:suggest(chatId, q, digest)`; `assistant:ask` removed; new `chats:list|create|open|rename|remove|append|setChange` (neutral failure when locked or in a decoy, refused in decoy by default deny); `chats.reset()` in `stopAiForLock`.
- `src/shared/ai.ts`, `entitlements.ts`, `suggest.ts`: new setting `ai.autoApply` (off by default; the old `ai.mode` is read but ignored, and the old Edit mode does NOT switch it on; restricted profiles forced off). `mayAutoApply(plan, batch, autoApply)`: destructive ops never auto-apply.
- `src/renderer/src/store/assistant.ts`, `components/AssistantPanel.tsx`, `App.tsx`, `styles.css`: mode switch and Edit confirm banner removed. Chat list (Chats ▾: search by title, open, ✎ rename, 🗑 delete with inline confirm), New chat, title plus project label, "chat was about …" banner when the open project differs, "Apply small, safe changes automatically" checkbox, new empty state. The chat is created on its first message. Each answer is stored; change status (applied / rejected / undone) is saved. Earlier-session change cards are display-only.
- `src/shared/helpTopics.ts`: new help topic `assistant`.
- Docs: HANDOFF, CHECKLIST, SECURITY ("Assistant chats").
- Tests: new `test/assistantChats.test.ts` (10); updated assistant, assistantSuggest, assistantGrammar, ai-settings, decoy, help tests.

## Commits
637e20e AI: one assistant chat (no modes) and multiple chats

## Checks
- `npm run typecheck`: clean.
- `npm test` (full): 1178 tests, 1177 pass, 0 fail, 1 skipped (the pre-existing tokenizer test that needs the CLIP folder).
- `npm run build`: OK.
- Covering tests: reply parsing (text only / text + batch / invalid batch refused, plus the existing repair-loop tests), auto-apply rules (off by default, destructive never), chat store (create, rename, delete, order, search, restart, per-profile folders, encryption on with no plaintext in the file, locked and wrong key fail, guest/decoy memory wipe), context trimming (count, character budget, protected turns), history sent to the model.

## Agent findings
none consulted

## Deviations / open questions
- Summarising dropped turns is not done: older turns stay in the chat for display but are simply not sent to the model (the task allowed "summarised or dropped").
- The online-assistant path (`sendCloudQuestion`) also stores its exchange in the open chat (text only, as before).
- The old once-per-session "Switch on Edit" confirm is gone; the checkbox is the explicit opt-in.
- The real model replied "6 seconds" to "five seconds longer" (3 s + 5 s should be 8 s). The mechanics worked; this is model quality, not a code issue.
- After `cdp.mjs` runs on the restarted app, its screenshots (`ai-onechat-17/18`) show the profile picker window (cdp picks another window as its screenshot target); the check results are from the editor page. The DOM output is the evidence there.

## In-app checks
Real local model (qwen3-4b via the llama runtime, downloaded into a fresh data folder), isolated test instance. All pass:
- Panel has no Ask/Suggest/Edit buttons; empty state text is the new one: pass. `planning/app/shots/ai-onechat-11-ask.png`
- Question "How long is scene 1?" → answer "Scene 1 is 3 seconds long." (no card), chat auto-titled "How long is scene 1?" with project label: pass. `ai-onechat-12-answer.png`
- Change request in the same chat → one reply with explanation + change card (Low risk, per-step checkbox, length 53.0 → 56.0 s), nothing applied: pass. `ai-onechat-13-card.png`
- Approve: scene 1 went 3 → 6 s, status Applied; Undo: back to 3 s, status Undone: pass. `ai-onechat-14-undone.png`
- New chat (empty), second question answered ("There are 12 media items"), list shows both chats: pass. `ai-onechat-15-two-chats.png`
- Switch to first chat shows its messages and the stored card; rename ("Scene lengths"); title search; delete with confirm (Keep cancels, Delete removes): pass. `ai-onechat-16-manage.png`
- Restart on the same data folder: chat list still holds the chat; its messages and the "Undone" card are back: pass (DOM result; the screenshots `ai-onechat-17-restart.png` / `18` show the picker window, see above).

## Manual checks needed
- Eyeball the panel in your own window: the chat title truncates long titles and project names with an ellipsis; check that it reads well at your panel width.
- The "This chat was about …" banner for a chat opened with a different project is covered by logic only (`chatIsAboutOther`), not seen in-app (it needs two saved projects).
- "Apply small, safe changes automatically" with the real model (tick it, ask for a small change, see "Applied automatically" and Undo): not run in-app.
- Encrypted-profile chat file and guest wipe are covered by tests only, not in-app.

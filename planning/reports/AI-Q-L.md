Task: AI-Q-L · Result: done

Changes:
- `src/main/ai/llamaServer.ts`: re-check generation/blocked after `freePort()` so a lock during start spawns nothing (qa blocker).
- `src/main/ai/assistant.ts`: `complete()` returns cancelled if aborted after the body is read, so a late reply can't enter history after `clear()`.
- `test/llama.test.ts`: +1 test (lock while choosing the port spawns nothing).
- `docs/HANDOFF.md` (Verification log), `docs/CHECKLIST.md` (Q-L ticked).

Commits: 69f97f5 AI: Q-L: mid-stage QA, fix start-vs-lock race

Checks: typecheck clean. Full `npm test`: 1132 tests, 1131 pass, 0 fail, 1 skipped (run before the fixes). After the fixes: `test/llama.test.ts` + `test/assistant.test.ts` 30/30. `npm run build` ok (before the fixes; the fixes are small and typecheck clean, build not re-run).

Agent findings (qa-engineer, L1-L4): one blocker, fixed (start-vs-lock race). Fixed: late reply after `clear()` (no dedicated test). Deferred, recorded in HANDOFF: digest fails open for protected items if the library snapshot is null or the asset unknown; `mayAutoApply` destructive check is a name regex (add an all-OPS snapshot test); Edit-confirm gate is UI-only; zipExtract missing a zip-size cap and some guard tests. Approval tokens judged correct.

Deviations / open questions: The digest fail-open item is a protection concern; I did not fix it because it was outside "run the checkpoint" scope. I recommend a fail-closed fix as the next small task, before L5.

In-app checks: Assistant panel on fresh data (not-installed state, three modes, input disabled): pass, `planning/app/shots/ai-q-l-panel.png`, looked at by eye (first-run setup dialog was also open, expected on fresh data).

Manual checks needed: lock/quit/force-kill during start or answer (llama-server.exe gone in seconds); decoy/profile switch; protected title not mentioned with `allowProtected` off in the packaged build; Edit-mode confirm and one-step undo; no `.tmp-*` folder after a mid-extract kill. The real model is still not installed (L1b measurement pending), so nothing was checked against it.

Task: MP3i-new-sources · Result: partial

Changes:
- `src/shared/playerSources.ts` (new): pure helper `isPlayableOutput` / `queueForOutputs` — local, non-protected (`mmlib:`), non-URL files with a supported `playerKind`; queue = the job's playable outputs starting at the clicked one.
- `src/renderer/src/store/player.ts`: `playOutputs(outputs, clicked)` calls the helper, then the existing `openPlayer` (docked; detach still goes through `player:detach` / `parsePlayerQueue`). No new IPC.
- `RenderDialog.tsx`: "Play in player" next to the existing "Play" (default player) in the export's finished state.
- `JobsPanel.tsx`: "Play output" for any finished (not active, outputs not deleted) job with a playable output (render, split, convert, extract/download …).
- `test/playerSources.test.ts` (new): supported/unsupported, protected, URL, missing/unknown clicked path, queue order.

Commits: 37d9b24 Player 1.6.4: MP3i-new-sources play finished exports and Jobs output in the player

Checks: typecheck clean. playerSources test 3/3. Full `npm test`: 1818 pass, 0 fail. `npm run build` not run (not the release step).

Agent findings: none consulted.

Deviations / open questions:
- No separate "Browser downloads list" or F3 download context menu exists in the code (BrowserView has only tab/page menus; `will-download` is prevented, downloads run as `extract` jobs). Browser downloads are therefore covered by "Play output" in the Jobs view. A dedicated downloads list/menu was not built (would be new UI beyond the audit). Decide whether MP3i needs one.
- No separate "after-export notice" with a file exists (the notices in App.tsx only report close/save state); the Export panel finished state is covered.
- Missing/deleted file: relies on the player's existing error panel (`describeMediaError`); no pre-check IPC added.
- Path validation in main: the docked player is renderer-only, as for Library; detach is validated by `parsePlayerQueue`. No extra "known locations" allow-list added in main.
- HANDOFF/CHECKLIST not updated (TASK didn't say the step completes).

In-app checks: none run (not done this unattended run).

Manual checks needed: finish a small export, click "Play in player" and "Play output" in Jobs; play a finished download job from Jobs; delete the file and retry (expect the player's error message); confirm a protected export shows no button while locked.

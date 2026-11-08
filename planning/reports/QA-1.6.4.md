Task: QA-1.6.4 · Result: partial (code gate passed and small fixes made; several in-app matrix items not run, listed below)

Changes:
- `src/main/playerWindow.ts`: `requestPlayerAction(raw, senderId)`: the detached player may only act on files of its own queue (editor unchanged). `resetPlayerWindow` no longer deletes the saved bounds in guest/decoy sessions.
- `src/main/index.ts`: `player:act` passes `e.sender.id`.
- `src/renderer/src/components/MediaPlayer.tsx`: player key handler ignores keys from a dialog/modal outside the player (Escape/Space no longer hijacked).
- `planning/app/checks/164-qa-run.mjs` (gitignored): new in-app QA check.

Commits: d2606eb QA: pre-1.6.4 checks

Checks: typecheck clean. Full `npm test`: 1824 tests, 1823 pass, 0 fail, 1 skipped (before and after the fixes). `npm run build` ok (twice).

Agent findings:
- qa-engineer: ready, no blockers; no 1.6.2 regression, playhead untouched, no protected/locked leaks. Fixed: key handler vs dialogs. NOT fixed (deferred): Stop releases only side A, compare side B and extracted-audio element keep decoders until compare ends/item changes (`MediaPlayer.tsx` stop ~631); silent feedback (`MediaLibrary.tsx:362` discards enqueue message, `store/player.ts:49` says "Added" when detached queue full, `RenderDialog.tsx:347` playOutputs no message); comment mismatch `store/player.ts:79`; missing unit tests: dropProtectedFromPlayer, enqueuePlayer full/detached, rangeToClipTrim at 29.97/23.976/unprobed/end, send-range on protected asset, trackFile/isQueuedPlayerPath guards, docked-player vs timeline key conflicts.
- senior-engineer: no security blocker. Fixed: `player:act` path-vs-queue check; reset bounds in guest/decoy. NOT fixed (deferred): `pruneProxies` (`proxies.ts:406`) can delete an in-flight audio/subtitle `.part` file (track jobs not in `running`); subtitle extraction not de-duplicated (`playerWindow.ts` ~366); loudness abort/cache global, cleared by player-window close and shared with editor; `playerTracks` re-probes on every call; document plaintext bounds file in docs/SECURITY.md; confirm editor never passes a staged plaintext copy of protected media to `player:tracks/audioTrack/loudness`.

Deviations / open questions:
- Not done (no practical unattended route or not available): 100/150/200% DPI, windowed/maximised matrix, two monitors, two-profile isolation, locked/hidden/decoy/protected in-app checks and plaintext-temp-file scan, old project fixtures load/save/export, playback during an active export, re-run of every MP3a–MP3j script with `164-QA-*` screenshots (only MP3g re-run, 4/4; other MP3 scripts have their own earlier screenshots).
- Exporting harness projects containing an MP4 fails in this environment ("Option not found"), already recorded in MP2 report, unrelated to the player (no render.ts change since v1.6.3). Preview-vs-export compare therefore used pictures only.
- The "playhead unchanged" check was vacuous (`window.__mmPreview` exposes no time field; both reads null). The export in the "with player" compare was reused from baseline, so only the Preview frame was re-grabbed.
- No unit test added for the two main-process fixes (playerWindow imports electron; no existing test harness for it).
- Deferred items above are small-to-medium; none block the 1.6.4 tag, but the pruneProxies/in-flight extraction race and the Stop-releases-B leak are worth fixing first.

In-app checks (`node planning/app/checks/164-qa-run.mjs`, 7/7 pass, run before and after fixes):
- Baseline Preview vs export, mean diff 0.646: PASS
- 1.6.2 controls present: PASS — `planning/app/shots/164-QA-player.png`
- Preview vs export with player open and playing: PASS
- Playhead unchanged: PASS (weak, see above)
- Queue panel opens: PASS — `planning/app/shots/164-QA-queue.png`
- Player closes, no video element left: PASS
- Preview vs export after close: PASS
- MP3g send range / undo / redo re-run: 4/4 PASS

Manual checks needed: DPI 100/150/200% and maximised/docked/detached look; second monitor and unplugged-display restore; two-profile isolation of queue/bounds/settings; locked folder with protected items in the queue (docked and detached); decoy session leaves no `player-window.json`; Escape/Space with the assign-to-panel chooser open over a docked player; Stop with compare on and non-default audio track (file handles); play an export from Jobs while it runs; open an old project, save, export; kill app mid audio extraction and look for orphan `*.part.m4a`.

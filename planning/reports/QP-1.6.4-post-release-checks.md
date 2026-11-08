Task: QP-1.6.4-post-release-checks · Result: partial

Changes:
- `MediaPlayer.tsx`: while Stopped, compare side B and the extracted-audio `<audio>` are unmounted (decoders/handles freed); Play remounts them.
- `playerWindow.ts`, `preload/index.ts`: detached enqueue returns the number added (0 = full).
- `store/player.ts`: real "queue full" message for the detached window.
- `MediaLibrary.tsx`: Play next / Add to queue shows the result message.
- `RenderDialog.tsx`: "Play in player" shows a note when nothing is playable.
- `planning/app/checks/164-qp-run.mjs` (gitignored): in-app check.

Commits: 2a82adf QA 1.6.4: Stop frees compare side B and extracted audio; real enqueue/play feedback

Checks: typecheck clean; full npm test 1824 tests, 1823 pass, 0 fail, 1 skipped; build ok.

Deviations / open questions:
- NOT run: DPI 100/150/200 and window-state look; two-profile isolation; locked folder with protected queue items; decoy player-window.json; Escape/Space with assign chooser; Jobs playback during export; old project open/save/export; kill during audio extraction (orphan .part.m4a); second monitor/unplugged display. Could not be driven unattended in this run; not claimed.
- Stop with a non-default audio track only covered structurally.
- Still deferred: pruneProxies can delete in-flight .part; subtitle extraction not de-duplicated; plaintext bounds file not in SECURITY.md; unit tests listed in QA-1.6.4.md.
- No critical/high issue found.

In-app checks (164-qp-run.mjs, 6/6 pass): player opens; queue rows; compare shows two videos (`planning/app/shots/164-qp-compare.png`); Stop releases A and B (`164-qp-stopped.png`); no audio element after Stop; Play reattaches (`164-qp-resumed.png`).

Manual checks needed: the NOT-run items above.

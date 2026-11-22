# IN-sync-b — clip sync worker + panel

Agent: Claude
Result: done

## What
Wired the pure core `src/shared/ingest/sync.ts` (IN-sync) to the app.
- `src/main/ingest/syncWorker.ts` (new): RIFF walker (fmt / bext time reference / iXML scene-take-tape), 8 kHz mono decode (WAV read directly in chunks; other containers via ffmpeg to stdout with `withLocalWhitelist`, never a file), `runSync`: timecode when both sides have it, else BWF, else waveform against every recorder. Several plausible recorders or a repetitive-sound peak = `ambiguous` (never first-wins). Offset sign: seconds to ADD to the recorder start (waveform lag is negated).
- `src/main/ingest/ipc.ts`: `ingest:syncPick` (dialogs run in main; window only gets ids + names; test hooks `MM_TEST_INGEST_SYNC_VIDEOS/RECORDERS`), `ingest:sync`, `ingest:syncCancel`. Preload `ingestSyncPick/ingestSync/ingestSyncCancel`.
- `src/renderer/src/components/ingest/IngestSyncPanel.tsx` + `store/ingestSync.ts` (shared Dialog/Button/Badge/ProgressBar). Command `media.ingestSync` (File › Import, Ctrl K, tier advanced, no shortcut). Decoy sessions: panel not mounted/openable (same as offload).

## Commits
See CODEX-LOG.md line (sha filled by the commit).

## Tests (real output)
- `test/ingest-sync-worker.test.ts` 3/3 (WAV bext+iXML parse, waveform matched at -2 s / ambiguous click track / missing / timecode / ambiguous TC, protected refused).
- `test/ingest-sync.test.ts` 6/6 (core). commands, shortcut snapshot, decoy, ffmpegProtocolWhitelist: 38/38 pass.
- `npm run typecheck`: clean. Full suite (dot reporter, 12 concurrency): no failures, exit 0. `npm run build`: ok. `npm run docs:map`: regenerated.
- Fixed along the way: command-map doc row, shortcut snapshot entry, ffmpeg spawn-site decision recorded in `test/ffmpegProtocolWhitelist.test.ts`, inventory regenerated (`npm run ui:inventory`).
- Harness `planning/app/checks/in-sync-ui.mjs`: ALL PASS 8 (matched at −2.000 s; click track ambiguous and "Nothing was applied"). Shots: `planning/app/shots/in-sync-{setup,results}-{mirage,light}-1366x768.png`.

## UI self-check (no mockup board exists for this panel; ux-guidelines)
Dialog L, shared buttons/badges; results table readable in Mirage and Light; offset no-wraps. Not checked: other themes/scales (follow-up).

## Codex decisions
- Protected media: only probed for timecode (runCapture, key by pipe). Waveform/BWF audio of protected files is refused ("not available for protected media"), so no derived data can exist on disk or in the cache. Decrypt-in-memory audio analysis is deferred.
- The IPC handler body (`runSync`) is tested directly with synthetic WAVs; the `electron`-bound handler is covered by the harness.
- Panel has minimal inline layout styling (no `.css`; styles.css not touched).

## Not done (follow-ups)
- Applying an offset to a clip (manager decision: explicit action, undo, additive optional clip field) — not in this task's checkpoints; needs a project-model change. Suggested next task: IN-sync-c.
- Help page/tutorial (docs/help is must-not-touch here); other-theme/scale screenshots; protected-media audio decode in memory.

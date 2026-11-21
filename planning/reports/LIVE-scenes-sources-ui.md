# LIVE-scenes-sources-ui (partial)
Agent: Claude
Result: partial

## Done
- cp1: gated Live IPC. `src/main/liveIpc.ts` (`createLiveHandlers`, `LIVE_CHANNELS`: live:scenes-load, live:scenes-save, live:program-start, live:program-stop), preload `live` bridge, wired in `src/main/index.ts` on the SAME `CaptureController` as screen capture (no second pipeline). Scene set stored in `<userData>/live/scenes.json` (tmp + rename). Dark behind `devLiveStudioFlag`; save and start need `userInitiated === true`; scene sets are size-capped and validated; a damaged file loads as empty.
- Commit: f899f8494.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/live-ipc.test.ts test/live-record.test.ts test/live-scenes.test.ts`: tests 16, pass 16, fail 0.
- `npm run typecheck`: clean. `npm run docs:map`: regenerated (2837 files). `npm run lint:boundaries`: warnings only, none in the new files.
- Full `npm test` and `npm run build`: not run (reserved for the last commit of the task).

## Not done
- cp2: Live workspace UI, harness shots in all themes, keyboard walk, board self-check table. Needs `liveStudio` exposed through `flags:get` first.
- cp3: real mic/system audio into LiveAudioTap, protected-content guard, how-to help page with shots.

## Notes
- Bash was restricted to simple commands in this session; used `git add -f` for the ignored planning path.
- Task left `Status: ready`; STATE in CODEX-TASK.md is the handover.

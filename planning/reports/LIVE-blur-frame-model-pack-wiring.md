# LIVE-blur-frame-model-pack-wiring
Agent: Claude
Result: partial (follow-up: planning/queue/1200cc-LIVE-blur-frame-model-pack-frame-path.md)

## Done
- cp1: `src/main/index/yunetProvider.ts` (`isYunetInstalled`, `createYunetProvider`): verifies every pinned file (size + SHA-256) before loading, uses `loadOrtRuntime` + `createOrtSession`, returns a `LiveTracker` or null (missing, altered, runtime/session failure). New test `test/live-yunet-provider.test.ts` 4/4.
- cp2 (UI part): LiveWorkspace shows **Download face model** under Auto-framing when `yunet-2023mar` + `ort-web-1.22.0` are not both installed (existing `models:status/download` API; download only on button press).
- cp3 (docs part): docs/help/live/README.md updated; states plainly the frame path is not connected and real-camera accuracy is hardware unverified.

## Tests
- `node --import ./test/ts-hooks.mjs --test` live-blur-effects, live-yunet-tracker, live-yunet-provider, live-framing: 22 pass, 0 fail.
- `npm run typecheck`: clean. Full npm test/build not run (not last commit of a stage).

## Not done / deviations
- Frame path (renderer -> index process -> SubjectBox) needs a new IPC surface; deferred to 1200cc with a senior-engineer design consult, so `LiveEffectsHost` still gets `tracker: null`. Auto-framing therefore still does not move the picture.
- No harness screenshot (feature not yet observable); queued in 1200cc.
- Runner autocheck fix (commit 5f723488d): `npm run lint:boundaries` re-run, passes ("UI layers ... ratchet ok", warnings only, pre-existing).
- Provider placed in new file `src/main/index/yunetProvider.ts` (not in Owns list; additive, main-process only).

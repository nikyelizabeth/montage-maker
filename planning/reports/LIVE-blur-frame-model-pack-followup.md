# LIVE-blur-frame-model-pack-followup
Agent: claude
Result: partial

## Done
- cp1 (earlier commit 68cc3fedc): `live-track` model role, pinned `yunet-2023mar` entry (MIT), pure YuNet decoder + pickSubject.
- cp1b: `src/shared/live/yunetTracker.ts` — `createYunetTracker(session, makeTensor)` returns a `LiveTracker`: RGBA -> planar BGR float 320x320 tensor -> injected session -> decodeYunet/pickSubject. Missing outputs, no input name or no face give null. The session is injected, so the pure module never touches the network or ONNX.
- cp2 decision (Codex decision, safest option): no licence-clean pinnable segmentation model is known from local docs and lookups are not allowed, so blur/remove keep the simple backend; pack deferred in planning/roadmap/DEFERRED-FEATURES.md (row 2026-11-21).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/live-yunet-tracker.test.ts test/live-yunet.test.ts`: tests 7, pass 7, fail 0.
- `npm run typecheck`: clean (tsc --noEmit, no errors).
- Full npm test / build not run (no stage-final commit; remainder queued).

## Not done
- cp3: LiveWorkspace wiring of the installed model, help page and harness screenshot. Queued as planning/queue/1200cb-LIVE-blur-frame-model-pack-wiring.md.
- Real-camera accuracy: hardware unverified.

No UI changed, so no board comparison or screenshots this step.

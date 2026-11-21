# LIVE-blur-frame report

Agent: Claude
Result: partial

## What / why
Audit (cp1): the AI foundation (`src/shared/ai.ts`) has only LLM/embedding model entries; there is no segmentation or tracking model and none can be bundled/downloaded without an owner-approved licence check. So I built the model-independent part (cp2, adapters) and did not fake a model.

- `src/shared/live/background.ts`: settings (off by default, clamped), `applyBackgroundRgba` (blur/remove, 3 quality modes, edge feather), temporal mask blend, `LiveBackgroundRunner` (sync per-frame, one inference at a time, drop when busy, missing/failed/empty/stalled model -> effect off + notice, frames untouched).
- `src/shared/live/framing.ts`: settings (off by default), `stepFraming` (bounded, speed-limited, smooth, loss holds framing, disable restores user crop exactly), `applyFramingRgba`, `LiveFramingRunner` (same non-blocking/timeout pattern).
- Both take an injected `LiveSegmenter` / `LiveTracker`; local-only, no network code.
- Help: docs/help/live/README.md section says plainly it is not available yet; offline help regenerated; MAP regenerated.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/live-blur.test.ts test/live-framing.test.ts`: 20 tests, pass 20, fail 0 (framing file re-run after edit: 10/10).
- `npm run typecheck`: clean.
- Full `npm test` / `npm run build`: NOT run this session (task is partial; no UI or runtime wiring changed). To run before the follow-up's last commit.
- No harness shots (no UI changed).

## Not done (follow-up planning/queue/1200b-LIVE-blur-frame-model-and-ui.md)
Model pack + licence record in DEPENDENCIES.md, compositor wiring, Inspector controls, harness shots, real webcam evidence (OWNER-PRESENT not used).

## Deviations
Controls UI hooks are pure settings/clean functions only; no UI. Single-process pure TS, no new IPC/process.

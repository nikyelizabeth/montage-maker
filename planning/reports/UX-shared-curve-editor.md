# UX-shared-curve-editor
Agent: claude
Result: partial

## What
Shared keyframe clipboard between video clips and music (SE-5 part 1).
- `src/shared/montage/keyClipboard.ts`: `copyKeys` / `planPaste` (relative timing, per-kind allowed props, clamp, key limit, set-vs-add).
- `src/renderer/src/store/keyframeEdits.ts`: `copyKeysOf`, `pasteKeysOn`, `hasKeyClip` (paste = one undo step via kfRun).
- `KeyframeLane.tsx`: Ctrl+C / Ctrl+V and Copy / Paste at playhead in the key context menu.
- Help: `docs/help/video/keyframe-lane.md`, linked in docs/help/README.md.
- Existing code check: the video/music-clip lane already had handles, multi-select, easing presets and a custom curve; the Music Studio arrangement automation lanes are still read-only polylines.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/keyframes.test.ts test/keyClipboard.test.ts`: tests 12, pass 12, fail 0.
- `npm run typecheck`: no errors. Full `npm test` and build not run (not the last commit of the task).
- No in-app harness or screenshots this session.

## Not done (follow-up 3554eb-UX-shared-curve-editor-b)
Shared curve component extracted from KeyframeLane, editable automation lanes in Arrangement, audio-automation ops and clipboard, 7-theme screenshots, UIREVIEW.

## Deviations
Did not update docs/MAP.md (a new shared module; MAP check not run).

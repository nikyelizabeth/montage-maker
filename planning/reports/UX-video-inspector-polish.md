# UX-video-inspector-polish

Agent: claude
Result: partial

## What
- Checkpoint 1 (commit 9d22f084): `src/renderer/src/components/ClipInspector.tsx` first block is compact label-left / value-right rows (shared `InspectorRow`, 28 px): Apply to, Clips (scope badge + count), Photo length (s), Flip. Titles is a collapsed `InspectorGroup` below the rows, ahead of Filters / Transition / Overlays. No behaviour or command change.
- Checkpoint 2: nothing to build. `CLIP_TAB_DEFS` in `src/shared/inspector.ts` already has `tab-color` ("Colour"); it appears whenever the selected clip has the `color` category. The demo clip shows Video/Audio/Speed/More, so no Colour tab in the shot.
- Checkpoint 3: harness shot run with `hw.ps1 check planning/app/checks/ux-video-fidelity-shot.mjs`; fresh `planning/reports/fidelity/video-advanced-app.png` (+ `-light`, `-hc`). Gate line added to `planning/reports/fidelity/SIGNOFF.md`.

## Checks (real output)
- `npm run typecheck`: clean.
- `npm test`: tests 2874, pass 2873, fail 0, skipped 1.
- `npm run build`: ok.
- Harness: PASS select-clip, mixer-drawer, metrics (1440x900, no horizontal overflow), preview-size, library-grid, 3 shots.

## Not done
- `video-advanced.png` was not recomposed: no image-composition tool available unattended (copy to that name was refused). `video-advanced-app.png` is the current evidence.
- Board rows Position / Speed / Stabilize / Look / Reframe are not in the inspector's first block (Speed lives in its own tab). Needs a separate design task; Manager stop is not set but the task says no follow-up file.
- Colour tab not visible for the demo clip.

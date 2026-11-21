# FIX-REVIEW-1.6.22-ml-keyframed-panel

Agent: Claude
Result: done

## What / why
- Panel masks with animated values (`ScenePanel.kf` maskX/Y/W/H/Feather/Opacity) now export per frame. `laneFilesFor` (render.ts) calls `ensureMaskSequence` with scene frames at scene-local time; `sceneGraph.ts` `keyMaskFx` uses `ffDrawnMaskSteps(..., seqFps = s.fps)` when the panel's mask file is a `%05d` sequence (works for rect/ellipse as well as polygon/Bezier; static rect masks still use geq).
- Keyframed notice narrowed to layers only; panel Inspector no longer shows it (`PanelVisibility.tsx` stopped passing `kf`, one line outside Owns, needed for the notice change). Help updated; `npm run docs:map` run.

## Codex decision (deviation from the task text)
The task assumed layer masks animate in the preview. They do not: `engine.ts` `keyMaskedSource` applies `l.masks` raw and nothing reads `layer.kf` (only the Inspector edits it). Exporting animated layer masks would break preview/export parity, so layers were NOT changed. Both hold the stored values, and `MASK_EXPORT_NOTICE_KEYFRAMED` is kept with new text saying layers are not played yet (preview and export agree). `maskExportGaps` keyframed field kept for layers.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/masks.test.ts test/panelEdges.test.ts test/layers.test.ts`: tests 46, pass 46, fail 0.
- New: scene-graph test for a keyframed panel (sequence + framerate in graph, no geq). The FFmpeg smoke (frame 0 vs last frame windows differ) already exercises the same `ffDrawnMaskSteps` sequence path used by panels and passes. No real full-export harness run for panels.

## Not done / follow-ups
- Layer mask animation (preview playback of `layer.kf` plus export together) is a separate feature; not queued.
- No full `npm test`/build run (small stage step).

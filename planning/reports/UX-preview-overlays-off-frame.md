# UX-preview-overlays-off-frame (audit F17)
Agent: Claude
Result: done

## What
Advanced Video preview: T+ / Add panel / Draw panel and the zoom, 1:1, capture, save, focus, full-screen cluster no longer float over the picture. They share one row above it (cluster right-aligned).
Touched: `src/renderer/src/components/PreviewPlayer.tsx` (cluster JSX moved into the tools row; `toolsInFlow` always true so the picture is sized with the row), `src/renderer/src/styles.css` (absolute overlays removed), `planning/design/DESIGN-DECISIONS.md`.

## Checks (real output)
- `npm run typecheck`: clean.
- `npm test`: tests 3215, pass 3214, fail 0.
- `npm run build`: built.
- Harness `ux-video-fidelity-shot.mjs --small`: all PASS. Shot `planning/reports/fidelity/video-advanced-1366x768.png` (read): picture not covered; tools row above it.

## Not done / notes
- At 1366x768 the picture is small (142x80, Fit 7%) because the Preview region is short; not caused by this change. Candidate for the polish backlog.
- Combined 1366 not shot separately; it uses the same PreviewPlayer component.
- qa:ui baselines not refreshed (no baseline run).
- ui:inventory not regenerated: no command or control added or removed.

# UX-estimate-chip-video-shots

Agent: Claude
Result: partial

## What
- Checkpoint 1 (check makes a Video project and shoots it): already done by 3451yb; not changed here.
- Checkpoint 2 (help page): copied the three Video advanced shots with `npm run help:shot` and added them to `docs/help/video/export-estimate-and-assistant.md`, under "The estimate chip in the Video studio, Advanced mode". The "not yet captured" sentence is replaced by a note that the Music Video shots are not added yet.
- Combined (Music Video) shots: NOT added. `planning/app/shots/estimate-ai-combined-*-1440x900.png` were taken before the owner's rename. They show the bar label "Combined studio", while `src/renderer/src/components/Header.tsx:342` now shows "Music Video studio". Putting them on the help page would show a label the app no longer uses. Retaking them needs a harness run (`planning/hw.ps1 check planning/app/checks/ux-estimate-ai-shots.mjs`), and this session cannot run `powershell -File` (CURRENT-RULES section "Side-by-side images"). Follow-up queue file: `planning/queue/3495bb-UX-estimate-chip-combined-shot.md`.

## Deviations from the task
- Task asked for 6 new images; 3 added (Video advanced mirage/light/hc). The other 3 (Combined) are deferred to the follow-up above, for the stale-label reason.

## Files
- `docs/help/video/images/estimate-chip-video-advanced-mirage.png` (copied from `planning/app/shots/estimate-ai-video-advanced-mirage-1440x900.png`, 137627 bytes)
- `docs/help/video/images/estimate-chip-video-advanced-light.png` (137265 bytes)
- `docs/help/video/images/estimate-chip-video-advanced-hc.png` (135461 bytes)
- `docs/help/video/export-estimate-and-assistant.md`
- `planning/reports/UX-estimate-chip-video-shots.md`
- `planning/queue/3495bb-UX-estimate-chip-combined-shot.md`

## Checks
- `npm run typecheck`: exit clean (no output from `tsc --noEmit`).
- Visual check of the Video advanced mirage shot: the chip "Est. export: up to 3 s" is shown before Export in the studio bar.
- Tests: none cover the help page (`grep docs/help` in `test/` returned no files). No full `npm test` run, because this is not the stage's last commit.

## Follow-ups
- 3495bb: retake and add the Combined (Music Video) estimate shots (queued).

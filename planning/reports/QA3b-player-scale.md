Task: QA3b-player-scale · Result: partial (no critical/high issue found; audio-only and animated alpha WebP could not be checked: no fixtures)

Changes:
- `src/renderer/src/styles.css`: `.lib-card .thumb` is `flex: 1 1 0; min-height: 0; overflow: hidden`, other card children `flex: none`. A tall picture no longer pushes the name below the fixed card height (the medium DPR 2 issue).
- `test/libraryCardCss.test.ts` (new): guards that rule.
- `planning/app/checks/162-qa3b-run.mjs` (new, gitignored): the whole in-app matrix. Log: `planning/app/shots/162-qa3b-log.json`.

Commits: 02f2017 UI 1.6.2: QA3b-player-scale Library card names no longer clipped at DPR 2

Checks: typecheck clean. New test 1/1. Full `npm test`: 1688 tests, 1687 pass, 0 fail. `npm run build` ok.

Deviations / open questions:
- NOT checked: audio-only playback and animated alpha WebP (no fixtures in planning/spikes/tm). Planner: provide one audio file and one animated WebP with alpha, then re-run the player step.
- 5,000 items = 3,000 distinct files used cyclically.
- Script artefact: "projectChanged true / undoRestores false" for Open in Split and Show in Library (`__mmPreview` is null outside Montage); media count stayed 8.

In-app checks (all PASS unless noted; shots `planning/app/shots/162-qa3-*.png`): DPR 1 and 2 Library card names (no overflow, row 2 visible); QF2 toolbar 1280x720 (31 px, no overflow); docked video/GIF/still; missing file (clear error); Mark In/Out; docked actions (add to project + undo, assign to panel refusal without a clip, capture, set thumbnail, add to Library, show in Project Media, Open in Split/Trim, show in Library, properties); detached player (plays; add to project + undo, capture, thumbnail, show in Library); playback during an export (player advanced 1.51 s, export done, project identical); 5,002-item project: 243 of 5,002 mounted (~27 columns on a 2560-wide screen), scroll median 23 ms / p95 39 ms / max 54 ms per frame, select-all 34 ms, heap 28 MB; UI5 budget (< 500 ms per op) met; no frame budget existed for scrolling; first paint not isolated (open incl. app restart ≈ 9 s).

Manual checks needed: audible sound (docked/detached, audio-only), animated alpha WebP, scroll feel at 5,000 items on a real display.

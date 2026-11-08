# UX-fidelity-docs-browser-player (partial)
Agent: Claude
Result: partial

## Done (commits on develop, see git log)
- cp2 Browser: Private Browsing badge inside the address bar (BrowserV3).
- cp3 Player: full-width scrubber, labelled Position/Duration counter block, queue rows with thumbnails, speed/audio/subtitle selects and A-B/Loop as pills, info as a 260 px side panel.
- cp4 (Player only): harness shot `planning/reports/fidelity/player-app.png` (Mirage, 1440x900, docked Player, 3-clip demo fixture), made by `planning/app/checks/ux-player-fidelity-shot.mjs` (after `npm run build`; output: PASS library / open-player / metrics / shot).

## Observed in the shot
- Scrubber is full width; Position/Duration counter block and Mirage timecode sit under it; A-B, In/Out, speed pill, volume, Norm, Fit/zoom, Compare present.
- Queue and Info are collapsed by default. Second shot `planning/reports/fidelity/player-app-panels.png` (same script; output: PASS open-panels {"queue":true,"info":true,"thumbs":3,"sw":1440,"w":1440}, PASS shot) shows both open: queue rows have 56x32 thumbnails with the active row highlighted, Info is a side panel beside the stage, no horizontal overflow.
- Visible differences vs PlayerV5 (side-by-side reviewed by eye, not signed off): the docked Player is a floating ~575 px panel over Library, not the full-studio layout with a large viewer, right-hand playlist and bottom transport bar; the Info side panel is cramped (two rows visible, scrolls) because the panel is small; the queue shows only name (no "Export · 4K" subtitle or duration); no comments / loudness cards (features not built); no chapter-coloured waveform. The full-studio Player layout is the main remaining gap and needs its own task.

## Not done
- Documents (cp1): BLOCKED, no Documents studio exists in src/renderer.
- Browser Downloads / Captures tabs and Save to Library: MISSING, backing feature not built (src/main/browser.ts has no downloads list or captures store).
- Chapter-coloured waveform scrubber, waveform A-B range: backing feature not built.
- Side-by-side PNG against PlayerV5 / BrowserV3 and fidelity checklist sign-off (FIDELITY-GATE.md); scale (125/150/200%), 1366x768 / 2560x1440 / 3440x1440 shots.

## Evidence added 2026-11-08 (later session)
- Light and High-contrast Player shots (panels open): `planning/reports/fidelity/player-app-light.png`, `player-app-hc.png`, from `planning/app/checks/ux-player-fidelity-shot.mjs` (sets data-theme/data-skin/data-contrast directly; `window.api.appearance.apply` does not change the DOM). Output: PASS metrics-light {"theme":"light","bg":"rgb(244, 245, 248)","sw":1440,"w":1440}; PASS metrics-hc {"theme":"dark","contrast":"high","bg":"rgb(0, 0, 0)","sw":1440,"w":1440}. Light shot reviewed: readable, queue row highlight and thumbnails fine, no overflow.
- `npm run build` ok. Full `npm test`: tests 2869, pass 2868, fail 0, skipped 1.
- Result stays partial: the full-studio Player layout, Browser downloads/captures, Documents and the manager side-by-side sign-off remain.
- Follow-up written: planning/queue/3444f9l-UX-player-full-studio-layout.md (full-studio Player, side-by-side, scale shots). Browser downloads/captures and Documents need feature tasks first (listed under Not done).
- Session close: no code change, no commands run beyond file edits. Agent: Claude

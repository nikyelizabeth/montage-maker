# UX-fidelity-docs-browser-player (partial)
Agent: Claude
Result: partial

## Done (commits on develop, see git log)
- cp2 Browser: Private Browsing badge inside the address bar (BrowserV3).
- cp3 Player: full-width scrubber, labelled Position/Duration counter block, queue rows with thumbnails, speed/audio/subtitle selects and A-B/Loop as pills, info as a 260 px side panel.
- cp4 (Player only): harness shot `planning/reports/fidelity/player-app.png` (Mirage, 1440x900, docked Player, 3-clip demo fixture), made by `planning/app/checks/ux-player-fidelity-shot.mjs` (after `npm run build`; output: PASS library / open-player / metrics / shot).

## Observed in the shot
- Scrubber is full width; Position/Duration counter block and Mirage timecode sit under it; A-B, In/Out, speed pill, volume, Norm, Fit/zoom, Compare present.
- Queue and Info panels are collapsed by default (buttons "Queue", "Info"), so thumbnails and the side panel are not visible in this shot; metrics show `.player-main` 558x188 and `.player-counter` present. Not verified by shot with Queue/Info open.
- Docked player is a floating panel over Library (existing behaviour), not the full-studio layout of PlayerV5.

## Not done
- Documents (cp1): BLOCKED, no Documents studio exists in src/renderer.
- Browser Downloads / Captures tabs and Save to Library: MISSING, backing feature not built (src/main/browser.ts has no downloads list or captures store).
- Chapter-coloured waveform scrubber, waveform A-B range: backing feature not built.
- Side-by-side PNG against PlayerV5 / BrowserV3 and fidelity checklist sign-off (FIDELITY-GATE.md); Light/HC/scale shots; full `npm test`.
- No queue follow-up files written (see CODEX-TASK STATE: task text may contain a Manager stop; remainder is listed here).

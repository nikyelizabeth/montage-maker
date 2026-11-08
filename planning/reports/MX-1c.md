# MX-1c mixer strip basics (report)
Agent: Claude
Result: done

## What
- cp1 name/colour/icon on the strip, one undoable setTrack (commit 68ba118).
- cp2 per-strip record-arm and read-only input label from the recorder status (58709d1). Arm is recording-session state (not saved in the project). The input select stays disabled with its reason because remapping inputs is not supported. In the harness the arm button is disabled with "No audio input is open. Choose an input in device setup." because the test machine session has no open input; arming with a real input was not exercised (untested here, not faked).
- cp3 typed exact value (9200849): click or Enter on the dB/pan readout opens a box; Enter applies as one command, Esc cancels, bad text keeps the box open with aria-invalid. Double-click reset, Ctrl/Cmd-drag, wheel were already done in MX-1b.
- cp4 view state (8c3001f): narrow/wide, Hide/Show/Show all, folder Collapse/Expand. Never saved and never sent to the engine, so hidden tracks keep playing and exporting (offline parity by construction).
- cp5 harness + help + full tests (this commit). Also fixed a `#888` colour literal (cp1 swatch rule) that made the token-coverage test fail.

## Tests
- mixerIdentity: 6/6 pass. typecheck clean.
- Full `npm test`: tests 2545, pass 2544, fail 0, skipped 1. `npm run build` ok. `npm run docs:map` regenerated (check was stale).
- Harness planning/app/checks/mx1c-strip-entry.mjs at 1280x800 and (…-4k.mjs) 3840x2160 DPR 1: all six checks pass (typed -6 dB, typed L40, bad text flagged, Esc keeps value, narrow toggles, hide 4->3 then show 4).
- Screenshots: planning/app/shots/mx1c-{entry,narrow,hidden}-<size>-dpr1.png; help copy docs/help/music/images/mx1c-strip-entry.png.

## Deviations / follow-ups
- 4K at DPR 1.5 not run. Folder collapse is covered by the unit test only (no folder track creation in the UI to drive in the harness).
- Input picker choice per strip and arming with a real input device remain untested/unsupported.

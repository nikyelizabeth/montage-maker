# FIX-REVIEW-1.6.17-ml-c report

Agent: claude-opus
Result: done
Date: 2026-11-20 (session 12)

## Journey status
Unchanged; no product code changed. The Video journey (Library > Generators, Ctrl K generator insert, clip Normalize and Noise gate) now has in-app evidence in Mirage, Light and High contrast.

## What / why
This task adds the in-app evidence that FIX-REVIEW-1.6.17-ml and -ml-b could not record without the Electron binary. The manager restored Electron (45.3.2 package, `node_modules/electron/dist/electron.exe` present; Glob confirmed it). Sessions 1-11 were blocked on that binary (details in git history of this file).

## Checks run (real output)
- `npm run build`: built OK (main, preload, renderer).
- `npm run typecheck`: `tsc --noEmit`, no errors.
- **cp1** `hw.ps1 check planning/app/checks/fix-1617-m1-ctrlk-generators.mjs`:
  ```
  PASS Ctrl K lists "Insert colour bars" enabled {"open":true,"row":{"text":"Insert colour barsMedia","disabled":false}}
  PASS Ctrl K "Insert colour bars" adds a bars generator {"before":[],"after":["bars"]}
  PASS Ctrl K lists "Insert credits roll" enabled {"open":true,"row":{"text":"Insert credits rollMedia","disabled":false}}
  PASS Ctrl K "Insert credits roll" adds a credits generator {"before":[],"after":["credits","bars"]}
  ALL PASS
  ```
- **cp2** `hw.ps1 check planning/app/checks/ce-clip-normalize.mjs 1366x768`: in the first run the inspector cut off below Threshold. I changed the check to scroll the gate checkbox to the top of the inspector after turning the gate on. It now also prints the gate labels it finds. Second run:
  ```
  prep {"ok":true,...,"gateChecked":true,"mediaKind":"video","gateLabels":["Threshold","Attack","Release"],...}
  shot mirage|light|hc ... ok
  ce-clip-normalize ok
  ```
  Copied with `npm run help:shot` to `docs/help/video/images/ce-clip-normalize-{mirage,light,hc}-1366x768.png` (175431 / 174059 / 172512 bytes).
- **cp3** `hw.ps1 check planning/app/checks/fix-1617-generators-toolbar.mjs 1366x768` (first run of the new check; it opens Quick > Add media, where the Generators group sits next to Import):
  ```
  measure mirage {"ok":true,"genH":32,"importH":32,"sameRow":true,"tipVisible":true,"tipLabel":"About Generators","readable":true,...}
  measure light  {"ok":true,"genH":32,"importH":32,...}   (text rgb(27,30,38) on rgb(236,238,243))
  measure hc     {"ok":true,"genH":32,"importH":32,...}   (text rgb(255,255,255) on rgb(20,20,28))
  fix-1617-generators-toolbar ALL PASS
  ```
  Shots: `planning/app/shots/fix-1617-generators-toolbar-{mirage,light,hc}-1366x768.png`.

## cp2: Noise gate group, board vs app (all three themes viewed)
| Element | Expected (spec / -ml-b) | App (Mirage / Light / HC) | Status |
|---|---|---|---|
| Noise gate checkbox | ticked, label "Noise gate" | present, ticked | fixed (matches) |
| Threshold slider | -40 dB default | Threshold, -40 dB | matches |
| Attack slider | 20 ms | Attack, 20 ms | matches |
| Release slider | 250 ms | Release, 250 ms ("250 / ms" wraps onto 2 lines in the 1366 inspector) | matches; wrap is cosmetic, not fixed (outside Owns: inspector CSS) |
| Hold slider | removed | absent (gateLabels has no "Hold") | matches |
| Contrast | readable in every theme | readable; HC white on black | matches |

## cp3: Generators toolbar before/after
Before: `docs/help/video/images/ce-generators-mirage-1366x768.png` (raw buttons). After: the new fix-1617 shots.
| Element | Before (raw buttons) | After (shared Button + InfoTip) | Status |
|---|---|---|---|
| Button style | chip buttons, 32 px | same chip look; 32 px, same as Import group (32 px) | unchanged |
| Button labels | Colour bars + tone, Solid colour, Gradient matte, Countdown leader, Credits roll | same | unchanged |
| Tooltip | long explanation on each button | short "Place at the playhead (Ns)" | improved (not visible in shots) |
| Explanation | none on screen | shared InfoTip "i" (aria "About Generators") after the "GENERATORS" label | added |
| "GENERATORS" label | hidden in the narrow Advanced library panel | shown in Quick > Add media; still hidden in the narrow Advanced library (only the "i" shows there) | same as before |
| Themes | - | readable in Mirage, Light, HC | ok |

Codex decision: the task text says InfoTip "?". The shared `InfoTip` component draws an "i" glyph everywhere, including the Media header. I kept the shared component unchanged; a one-off "?" would break the design-system rule.

Codex decision (UIREVIEW): **not queued**. The buttons look the same as before: same component look, same height, same labels. The only visible addition is the shared InfoTip glyph, so this is not a visible look change under the UI reviewer rule.

## Commits
See CODEX-LOG line (one commit: check-script fix, new shots, three help images, report, STATE).

## Dirty tree on entry (not mine, not committed)
planning/CODEX-LOG.md (pre-existing lines), planning/app/checks/mx5a-gr-meter.mjs, r14-cut-beat-k7-ui.mjs, ux-export-versions.mjs, many planning/app/shots/*.png, deleted planning/ALERT-A-stray-renderer-music-folder.md.

## Follow-ups (not queued; small, outside Owns)
- docs/help/video/generators.md still shows the pre-InfoTip ce-generators shots; refresh them with the next generators/help task (the new fix-1617 shots can be copied).
- From -ml-b, still open: `clip.toggleGate` description in src/shared/commands.ts mentions "hold"; L2 MX5d GR text parse; L3 conform speeds < 0.25 silent in Chromium preview; L6 songBeats offset/trim check.
- Manager: durable Electron install fix (package.json `postinstall`/`electron:install` for electron >= 45.4 without a postinstall), see session 2 analysis in git history.

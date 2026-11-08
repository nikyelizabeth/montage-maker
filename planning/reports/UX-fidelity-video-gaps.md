# UX-fidelity-video-gaps
Agent: claude
Result: partial (CP2-CP4 done; CP1 finished but qa:ui reports 121 high, not "no critical/high")

## CP1 qa:ui
`npm run qa:ui` in the foreground finished (about 8 min; no new screenshots from 169 for ~7 min near "transition: selection", then it completed, so it is slow, not hung). Final line: `qa:ui: FAIL (pass 226, fail 121, untested 89, blocking 121) -> planning/reports/qa-ui-1.6.7.md`.
Failures seen: design-tokens lint (BrandMark.tsx 2 raw colours, styles.css 1 raw colour and 22 raw font sizes), visual diffs over the 2% limit on Home, Library, Settings, Profile, Player, Gallery, dialogs at all themes/sizes, axe `label-content-name-mismatch` (serious) on `.home-search` and `.studio-bar-title`, and video/music/combined/convert/split/jobs/browser "not reachable in this window/size" (untested). These span the whole app and are outside this task's Owns (Video Studio Advanced only); not fixed here.

## CP2 Light timeline
The dark canvas was a harness artifact (data-theme set without the `mm-appearance` event the canvas listens for). Fixed in planning/app/checks/ux-video-fidelity-shot.mjs. planning/reports/fidelity/video-advanced-light.png shows a light timeline. No app code change.

## CP3 Timeline height
The same 1440x900 shot shows Panel 1 filmstrip and Music waveform rows. No code change needed.

## CP4
planning/reports/UX-fidelity-video.md updated (Light and height lines, filmstrip checklist item). Harness run output: all PASS (select-clip, mixer-drawer, metrics, preview-size, library-grid, 3 shots).

## Not done
- Fix the 121 qa:ui high findings (design-token lint, axe label-content-name-mismatch, visual baselines). They belong to separate tasks; no follow-up file was created because I did not check whether queued tasks already cover them.
- MISSING board items stay MISSING (unbuilt features).

# Task

Status: queued
Model: sonnet
Agents: cursor,claude
Id: FIX-CE-waveform-meters-review
Release: 1.6.17
Lane: B
Size: small
Depends: UIREVIEW-CE-waveform-meters
Owns: src/renderer/store/waveformMeters.ts, src/renderer/components/TimelineView.tsx, src/renderer/styles.css (waveform/meter selectors only), planning/app/checks/ce-waveform-meters.mjs, planning/app/shots/ce-waveform-meters-*, docs/help/video/waveform-zoom-lane-meters.md, docs/help/video/images/ce-waveform-meters-*
Must-not-touch: native/, protected-media paths, baselines, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the differences in planning/reports/UIREVIEW-CE-waveform-meters.md. Keep the rules: meters read `preview.waveform` only; zoom is display-only, never gain.

## Checkpoints
1. Lane-header meters (review #1): make the peak/RMS meters visible in the Music and panel headers at the default lane height. Done when a harness shot taken during playback shows a non-empty meter in the Music header in Mirage, and the check asserts the meter canvas has non-zero size and drawn pixels.
2. 150% (review #2): make the harness apply the real UI scale used by the app, using the setting the app uses and not just `dataset.uiScale`. Done when the 150% shot has larger controls than the 100% shot, and the check compares the toolbar button height.
3. Zoomed shot (review #3): add a shot after W+ twice (Mirage). Done when the music waveform height is visibly larger than in the W1 shot, and the check asserts the lane waveform height.
4. Labels (review #4): add a title/tooltip and a group aria-label ("Waveform height") to W−/W1/W+. Done when the check reads the titles.
5. Light contrast (review #5): make the waveform past the video end readable in Light. Done when the Light shot shows visible waveform detail there.
6. Re-shoot all themes, copy shots to docs/help/video/images, run `npm run typecheck` and `node --import ./test/ts-hooks.mjs --test test/waveformMeters.test.ts`, commit, and queue `0400b042b-UIREVIEW-CE-waveform-meters.md` from planning/templates/UIREVIEW-TEMPLATE.md.

## Manager decisions
- Review-loop cap: one fix round; further differences go to queue-hold.

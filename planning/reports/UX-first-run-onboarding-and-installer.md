# UX-first-run-onboarding-and-installer
Agent: Claude
Result: partial

## What was done
- CP2: Help > Replay intro (`help.replayIntro`, Ctrl K); replay leaves recorded setup status alone. Existing users already get the intro, not Setup (`startupPrompt()`).
- CP3: start routing already existed (`startRoute()`, `Profile.autoOpen`); no change needed.
- CP4: build/icon.svg, `npm run icons:build` (png/256/ico), win/mac/linux icon + NSIS fields; `npm run dist` built dist-dev\Montage-Maker-Setup-1.6.7.exe locally, no upload. Installer not run (would install on this PC), so no installer screenshots.
- CP5: docs/help/settings/first-run-and-installer.md + link in docs/help/README.md.
- Full checks: `npm test` tests 2680, pass 2679, fail 0, skipped 1. `npm run build` OK.

## Codex decisions
- CP1 "look" step not added as a new step: the Interface step already holds scale/motion/tooltips and themes are in Preferences > Appearance; a new step would change draft/apply logic for little gain. Studios step not added: only Video Studio exists with musicStudio off.
- BrowserWindow icon not set: the packaged exe embeds the icon.

## Not done / deviations
- No harness skip/full-path onboarding check and no Setup/installer screenshots (CP1 done-when, CP5 screenshots).

## Follow-ups
- Harness check + screenshots for Setup and Replay intro (low priority; queue file written).

# qa:ui report 1.6.7

Date: 2026-11-08
Result: FAIL (release blocked)
Checks: 148 | pass 115 | fail 28 | untested 5 | blocking 28
Mode: full (smoke matrix)

## Failures and untested

| Severity | Status | Stage | Check | Detail |
|---|---|---|---|---|
| high | fail | visual | video-mirage-1366x768@100 | 37.47% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | music-mirage-1366x768@100 | 18.90% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | combined-mirage-1366x768@100 | 6.64% of pixels differ (limit 2%) (region x0-1365 y1-766) |
| high | fail | visual | library-mirage-1366x768@100 | 8.07% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | convert-mirage-1366x768@100 | 14.89% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | split-mirage-1366x768@100 | 6.41% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | jobs-mirage-1366x768@100 | 9.11% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | browser-mirage-1366x768@100 | 10.48% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | home-mirage-1366x768@100 | 37.26% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | dialog-command-search-mirage-1366x768@100 | 11.82% of pixels differ (limit 2%) (region x0-1365 y1-764) |
| high | fail | visual | settings-mirage-1366x768@100 | 12.75% of pixels differ (limit 2%) (region x0-1365 y1-764) |
| high | fail | visual | profile-mirage-1366x768@100 | 12.96% of pixels differ (limit 2%) (region x0-1365 y1-764) |
| high | fail | visual | player-mirage-1366x768@100 | 80.52% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | video-light-1366x768@100 | 32.89% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | music-light-1366x768@100 | 9.06% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | combined-light-1366x768@100 | 7.19% of pixels differ (limit 2%) (region x0-1365 y1-766) |
| high | fail | visual | library-light-1366x768@100 | 8.49% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | convert-light-1366x768@100 | 14.82% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | split-light-1366x768@100 | 7.02% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | jobs-light-1366x768@100 | 8.91% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | browser-light-1366x768@100 | 9.98% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | home-light-1366x768@100 | 20.42% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | dialog-command-search-light-1366x768@100 | 13.53% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | settings-light-1366x768@100 | 13.78% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | profile-light-1366x768@100 | 16.59% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | player-light-1366x768@100 | 82.33% of pixels differ (limit 2%) (region x0-1365 y0-766) |
| high | fail | visual | gallery-mirage-1366x768@100 | 6.15% of pixels differ (limit 2%) (region x15-1362 y20-767) |
| high | fail | visual | gallery-light-1366x768@100 | 5.74% of pixels differ (limit 2%) (region x15-1362 y20-767) |
| medium | untested | harness | login (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | live (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | capture (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | image (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | documents (untested: not present in this build) | no command, window or feature flag exists for it yet |

## All checks

| Stage | Check | Status |
|---|---|---|
| lint | design-tokens: raw colours / font sizes within allowlist | pass |
| lint | one-off controls: raw button/select/input outside ui/ within allowlist (use the shared library) | pass |
| functional | feature reachability vs inventory + shortcut map unchanged (test/uiReachability.test.ts) | pass |
| functional | video-job click count: at least 25% fewer clicks than 1.6.6 (stored ux-click-count results) | pass |
| visual | video-mirage-1366x768@100 | fail |
| a11y | axe video-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport video-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items video-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring video-mirage-1366x768@100 | pass |
| visual | music-mirage-1366x768@100 | fail |
| a11y | axe music-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport music-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items music-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring music-mirage-1366x768@100 | pass |
| visual | combined-mirage-1366x768@100 | fail |
| a11y | axe combined-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport combined-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items combined-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring combined-mirage-1366x768@100 | pass |
| visual | library-mirage-1366x768@100 | fail |
| a11y | axe library-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport library-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items library-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring library-mirage-1366x768@100 | pass |
| visual | convert-mirage-1366x768@100 | fail |
| a11y | axe convert-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport convert-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items convert-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring convert-mirage-1366x768@100 | pass |
| visual | split-mirage-1366x768@100 | fail |
| a11y | axe split-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport split-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items split-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring split-mirage-1366x768@100 | pass |
| visual | jobs-mirage-1366x768@100 | fail |
| a11y | axe jobs-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport jobs-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items jobs-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring jobs-mirage-1366x768@100 | pass |
| visual | browser-mirage-1366x768@100 | fail |
| a11y | axe browser-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport browser-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items browser-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring browser-mirage-1366x768@100 | pass |
| visual | home-mirage-1366x768@100 | fail |
| a11y | axe home-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport home-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items home-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring home-mirage-1366x768@100 | pass |
| visual | dialog-command-search-mirage-1366x768@100 | fail |
| a11y | axe dialog-command-search-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items dialog-command-search-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-mirage-1366x768@100 | pass |
| visual | settings-mirage-1366x768@100 | fail |
| a11y | axe settings-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport settings-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items settings-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring settings-mirage-1366x768@100 | pass |
| visual | profile-mirage-1366x768@100 | fail |
| a11y | axe profile-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport profile-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items profile-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring profile-mirage-1366x768@100 | pass |
| visual | player-mirage-1366x768@100 | fail |
| a11y | axe player-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport player-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items player-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring player-mirage-1366x768@100 | pass |
| visual | video-light-1366x768@100 | fail |
| a11y | axe video-light-1366x768@100 | pass |
| layout | fixed elements inside viewport video-light-1366x768@100 | pass |
| layout | no clipped toolbar items video-light-1366x768@100 | pass |
| keyboard | controls named + focus ring video-light-1366x768@100 | pass |
| visual | music-light-1366x768@100 | fail |
| a11y | axe music-light-1366x768@100 | pass |
| layout | fixed elements inside viewport music-light-1366x768@100 | pass |
| layout | no clipped toolbar items music-light-1366x768@100 | pass |
| keyboard | controls named + focus ring music-light-1366x768@100 | pass |
| visual | combined-light-1366x768@100 | fail |
| a11y | axe combined-light-1366x768@100 | pass |
| layout | fixed elements inside viewport combined-light-1366x768@100 | pass |
| layout | no clipped toolbar items combined-light-1366x768@100 | pass |
| keyboard | controls named + focus ring combined-light-1366x768@100 | pass |
| visual | library-light-1366x768@100 | fail |
| a11y | axe library-light-1366x768@100 | pass |
| layout | fixed elements inside viewport library-light-1366x768@100 | pass |
| layout | no clipped toolbar items library-light-1366x768@100 | pass |
| keyboard | controls named + focus ring library-light-1366x768@100 | pass |
| visual | convert-light-1366x768@100 | fail |
| a11y | axe convert-light-1366x768@100 | pass |
| layout | fixed elements inside viewport convert-light-1366x768@100 | pass |
| layout | no clipped toolbar items convert-light-1366x768@100 | pass |
| keyboard | controls named + focus ring convert-light-1366x768@100 | pass |
| visual | split-light-1366x768@100 | fail |
| a11y | axe split-light-1366x768@100 | pass |
| layout | fixed elements inside viewport split-light-1366x768@100 | pass |
| layout | no clipped toolbar items split-light-1366x768@100 | pass |
| keyboard | controls named + focus ring split-light-1366x768@100 | pass |
| visual | jobs-light-1366x768@100 | fail |
| a11y | axe jobs-light-1366x768@100 | pass |
| layout | fixed elements inside viewport jobs-light-1366x768@100 | pass |
| layout | no clipped toolbar items jobs-light-1366x768@100 | pass |
| keyboard | controls named + focus ring jobs-light-1366x768@100 | pass |
| visual | browser-light-1366x768@100 | fail |
| a11y | axe browser-light-1366x768@100 | pass |
| layout | fixed elements inside viewport browser-light-1366x768@100 | pass |
| layout | no clipped toolbar items browser-light-1366x768@100 | pass |
| keyboard | controls named + focus ring browser-light-1366x768@100 | pass |
| visual | home-light-1366x768@100 | fail |
| a11y | axe home-light-1366x768@100 | pass |
| layout | fixed elements inside viewport home-light-1366x768@100 | pass |
| layout | no clipped toolbar items home-light-1366x768@100 | pass |
| keyboard | controls named + focus ring home-light-1366x768@100 | pass |
| visual | dialog-command-search-light-1366x768@100 | fail |
| a11y | axe dialog-command-search-light-1366x768@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-light-1366x768@100 | pass |
| layout | no clipped toolbar items dialog-command-search-light-1366x768@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-light-1366x768@100 | pass |
| visual | settings-light-1366x768@100 | fail |
| a11y | axe settings-light-1366x768@100 | pass |
| layout | fixed elements inside viewport settings-light-1366x768@100 | pass |
| layout | no clipped toolbar items settings-light-1366x768@100 | pass |
| keyboard | controls named + focus ring settings-light-1366x768@100 | pass |
| visual | profile-light-1366x768@100 | fail |
| a11y | axe profile-light-1366x768@100 | pass |
| layout | fixed elements inside viewport profile-light-1366x768@100 | pass |
| layout | no clipped toolbar items profile-light-1366x768@100 | pass |
| keyboard | controls named + focus ring profile-light-1366x768@100 | pass |
| visual | player-light-1366x768@100 | fail |
| a11y | axe player-light-1366x768@100 | pass |
| layout | fixed elements inside viewport player-light-1366x768@100 | pass |
| layout | no clipped toolbar items player-light-1366x768@100 | pass |
| keyboard | controls named + focus ring player-light-1366x768@100 | pass |
| visual | gallery-mirage-1366x768@100 | fail |
| visual | gallery-light-1366x768@100 | fail |
| harness | login (untested: not present in this build) | untested |
| harness | live (untested: not present in this build) | untested |
| harness | capture (untested: not present in this build) | untested |
| harness | image (untested: not present in this build) | untested |
| harness | documents (untested: not present in this build) | untested |
| driver | popout-dock-restore | pass |
| driver | undo-redo add title | pass |
| driver | undo-redo add transition | pass |
| driver | undo-redo clip volume | pass |
| taskbar | taskbar work area: window inside the display work area | pass |
| taskbar | taskbar work area: menus, popovers and toasts inside the visible window | pass |
| layout | uiScale 150 at 1366x768: layout checks | pass |

# qa:ui report 1.6.23

Date: 2026-11-21
Result: FAIL (release blocked)
Checks: 731 | pass 696 | fail 30 | untested 5 | blocking 24
Mode: full (pr matrix)
Test window mode: desktop
Focus log: 90 events (suppress 0, steal 3, reveal 37, moved to desktop 19)

## Failures and untested

| Severity | Status | Stage | Check | Detail |
|---|---|---|---|---|
| high | fail | visual | home-mirage-1366x768@100 | 5.23% of pixels differ (limit 2%) (region x0-1365 y37-767) |
| high | fail | visual | dialog-command-search-mirage-1366x768@100 | 2.96% of pixels differ (limit 2%) (region x0-1365 y38-767) |
| high | fail | visual | settings-mirage-1366x768@100 | 16.14% of pixels differ (limit 2%) (region x0-1365 y25-767) |
| high | fail | visual | profile-mirage-1366x768@100 | 10.22% of pixels differ (limit 2%) (region x0-1365 y38-767) |
| high | fail | visual | home-light-1366x768@100 | 4.49% of pixels differ (limit 2%) (region x0-1365 y37-765) |
| high | fail | visual | dialog-command-search-light-1366x768@100 | 3.20% of pixels differ (limit 2%) (region x0-1365 y37-767) |
| high | fail | visual | settings-light-1366x768@100 | 17.65% of pixels differ (limit 2%) (region x0-1365 y25-767) |
| high | fail | visual | profile-light-1366x768@100 | 11.00% of pixels differ (limit 2%) (region x0-1365 y37-767) |
| high | fail | visual | home-hc-1366x768@100 | 5.28% of pixels differ (limit 2%) (region x0-1365 y37-767) |
| high | fail | visual | dialog-command-search-hc-1366x768@100 | 3.37% of pixels differ (limit 2%) (region x0-1365 y37-767) |
| high | fail | visual | settings-hc-1366x768@100 | 16.50% of pixels differ (limit 2%) (region x0-1365 y25-767) |
| high | fail | visual | profile-hc-1366x768@100 | 10.69% of pixels differ (limit 2%) (region x0-1365 y37-767) |
| high | fail | visual | home-mirage-1366x768@150 | 5.14% of pixels differ (limit 2%) (region x0-2048 y56-1151) |
| high | fail | visual | dialog-command-search-mirage-1366x768@150 | 2.84% of pixels differ (limit 2%) (region x0-2048 y57-1151) |
| high | fail | visual | settings-mirage-1366x768@150 | 14.93% of pixels differ (limit 2%) (region x0-2048 y37-1151) |
| high | fail | visual | profile-mirage-1366x768@150 | 9.48% of pixels differ (limit 2%) (region x0-2048 y57-1151) |
| high | fail | visual | home-light-1366x768@150 | 4.32% of pixels differ (limit 2%) (region x0-2048 y56-1147) |
| high | fail | visual | dialog-command-search-light-1366x768@150 | 2.99% of pixels differ (limit 2%) (region x0-2048 y56-1151) |
| high | fail | visual | settings-light-1366x768@150 | 16.50% of pixels differ (limit 2%) (region x0-2048 y37-1151) |
| high | fail | visual | profile-light-1366x768@150 | 10.28% of pixels differ (limit 2%) (region x0-2048 y56-1151) |
| high | fail | visual | home-hc-1366x768@150 | 5.20% of pixels differ (limit 2%) (region x0-2048 y56-1151) |
| high | fail | visual | dialog-command-search-hc-1366x768@150 | 3.13% of pixels differ (limit 2%) (region x0-2048 y56-1151) |
| high | fail | visual | settings-hc-1366x768@150 | 15.21% of pixels differ (limit 2%) (region x0-2048 y37-1151) |
| high | fail | visual | profile-hc-1366x768@150 | 9.82% of pixels differ (limit 2%) (region x0-2048 y56-1151) |
| medium | untested | harness | login (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | live (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | capture (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | image (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | documents (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | fail | visual | home-mirage-1920x1080@100 | 0.28% of pixels differ (limit 0.2%) (region x792-1417 y38-71) |
| medium | fail | visual | home-light-1920x1080@100 | 0.28% of pixels differ (limit 0.2%) (region x792-1419 y38-144) |
| medium | fail | visual | home-hc-1920x1080@100 | 0.29% of pixels differ (limit 0.2%) (region x792-1417 y38-144) |
| medium | fail | visual | home-mirage-1920x1080@150 | 0.26% of pixels differ (limit 0.2%) (region x1180-2125 y57-107) |
| medium | fail | visual | home-light-1920x1080@150 | 0.27% of pixels differ (limit 0.2%) (region x1180-2130 y57-216) |
| medium | fail | visual | home-hc-1920x1080@150 | 0.27% of pixels differ (limit 0.2%) (region x1180-2125 y57-216) |

## All checks

| Stage | Check | Status |
|---|---|---|
| lint | design-tokens: raw colours / font sizes within allowlist | pass |
| lint | one-off controls: raw button/select/input outside ui/ within allowlist (use the shared library) | pass |
| functional | feature reachability vs inventory + shortcut map unchanged (test/uiReachability.test.ts) | pass |
| functional | video-job click count: at least 25% fewer clicks than 1.6.6 (stored ux-click-count results) | pass |
| visual | video-mirage-1366x768@100 | pass |
| a11y | axe video-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport video-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items video-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring video-mirage-1366x768@100 | pass |
| visual | music-mirage-1366x768@100 | pass |
| a11y | axe music-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport music-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items music-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring music-mirage-1366x768@100 | pass |
| visual | combined-mirage-1366x768@100 | pass |
| a11y | axe combined-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport combined-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items combined-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring combined-mirage-1366x768@100 | pass |
| visual | library-mirage-1366x768@100 | pass |
| a11y | axe library-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport library-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items library-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring library-mirage-1366x768@100 | pass |
| visual | convert-mirage-1366x768@100 | pass |
| a11y | axe convert-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport convert-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items convert-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring convert-mirage-1366x768@100 | pass |
| visual | split-mirage-1366x768@100 | pass |
| a11y | axe split-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport split-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items split-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring split-mirage-1366x768@100 | pass |
| visual | jobs-mirage-1366x768@100 | pass |
| a11y | axe jobs-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport jobs-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items jobs-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring jobs-mirage-1366x768@100 | pass |
| visual | browser-mirage-1366x768@100 | pass |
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
| visual | player-mirage-1366x768@100 | pass |
| a11y | axe player-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport player-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items player-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring player-mirage-1366x768@100 | pass |
| visual | video-light-1366x768@100 | pass |
| a11y | axe video-light-1366x768@100 | pass |
| layout | fixed elements inside viewport video-light-1366x768@100 | pass |
| layout | no clipped toolbar items video-light-1366x768@100 | pass |
| keyboard | controls named + focus ring video-light-1366x768@100 | pass |
| visual | music-light-1366x768@100 | pass |
| a11y | axe music-light-1366x768@100 | pass |
| layout | fixed elements inside viewport music-light-1366x768@100 | pass |
| layout | no clipped toolbar items music-light-1366x768@100 | pass |
| keyboard | controls named + focus ring music-light-1366x768@100 | pass |
| visual | combined-light-1366x768@100 | pass |
| a11y | axe combined-light-1366x768@100 | pass |
| layout | fixed elements inside viewport combined-light-1366x768@100 | pass |
| layout | no clipped toolbar items combined-light-1366x768@100 | pass |
| keyboard | controls named + focus ring combined-light-1366x768@100 | pass |
| visual | library-light-1366x768@100 | pass |
| a11y | axe library-light-1366x768@100 | pass |
| layout | fixed elements inside viewport library-light-1366x768@100 | pass |
| layout | no clipped toolbar items library-light-1366x768@100 | pass |
| keyboard | controls named + focus ring library-light-1366x768@100 | pass |
| visual | convert-light-1366x768@100 | pass |
| a11y | axe convert-light-1366x768@100 | pass |
| layout | fixed elements inside viewport convert-light-1366x768@100 | pass |
| layout | no clipped toolbar items convert-light-1366x768@100 | pass |
| keyboard | controls named + focus ring convert-light-1366x768@100 | pass |
| visual | split-light-1366x768@100 | pass |
| a11y | axe split-light-1366x768@100 | pass |
| layout | fixed elements inside viewport split-light-1366x768@100 | pass |
| layout | no clipped toolbar items split-light-1366x768@100 | pass |
| keyboard | controls named + focus ring split-light-1366x768@100 | pass |
| visual | jobs-light-1366x768@100 | pass |
| a11y | axe jobs-light-1366x768@100 | pass |
| layout | fixed elements inside viewport jobs-light-1366x768@100 | pass |
| layout | no clipped toolbar items jobs-light-1366x768@100 | pass |
| keyboard | controls named + focus ring jobs-light-1366x768@100 | pass |
| visual | browser-light-1366x768@100 | pass |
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
| visual | player-light-1366x768@100 | pass |
| a11y | axe player-light-1366x768@100 | pass |
| layout | fixed elements inside viewport player-light-1366x768@100 | pass |
| layout | no clipped toolbar items player-light-1366x768@100 | pass |
| keyboard | controls named + focus ring player-light-1366x768@100 | pass |
| visual | video-hc-1366x768@100 | pass |
| a11y | axe video-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport video-hc-1366x768@100 | pass |
| layout | no clipped toolbar items video-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring video-hc-1366x768@100 | pass |
| visual | music-hc-1366x768@100 | pass |
| a11y | axe music-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport music-hc-1366x768@100 | pass |
| layout | no clipped toolbar items music-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring music-hc-1366x768@100 | pass |
| visual | combined-hc-1366x768@100 | pass |
| a11y | axe combined-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport combined-hc-1366x768@100 | pass |
| layout | no clipped toolbar items combined-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring combined-hc-1366x768@100 | pass |
| visual | library-hc-1366x768@100 | pass |
| a11y | axe library-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport library-hc-1366x768@100 | pass |
| layout | no clipped toolbar items library-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring library-hc-1366x768@100 | pass |
| visual | convert-hc-1366x768@100 | pass |
| a11y | axe convert-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport convert-hc-1366x768@100 | pass |
| layout | no clipped toolbar items convert-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring convert-hc-1366x768@100 | pass |
| visual | split-hc-1366x768@100 | pass |
| a11y | axe split-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport split-hc-1366x768@100 | pass |
| layout | no clipped toolbar items split-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring split-hc-1366x768@100 | pass |
| visual | jobs-hc-1366x768@100 | pass |
| a11y | axe jobs-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport jobs-hc-1366x768@100 | pass |
| layout | no clipped toolbar items jobs-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring jobs-hc-1366x768@100 | pass |
| visual | browser-hc-1366x768@100 | pass |
| a11y | axe browser-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport browser-hc-1366x768@100 | pass |
| layout | no clipped toolbar items browser-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring browser-hc-1366x768@100 | pass |
| visual | home-hc-1366x768@100 | fail |
| a11y | axe home-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport home-hc-1366x768@100 | pass |
| layout | no clipped toolbar items home-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring home-hc-1366x768@100 | pass |
| visual | dialog-command-search-hc-1366x768@100 | fail |
| a11y | axe dialog-command-search-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-hc-1366x768@100 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-1366x768@100 | pass |
| visual | settings-hc-1366x768@100 | fail |
| a11y | axe settings-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport settings-hc-1366x768@100 | pass |
| layout | no clipped toolbar items settings-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring settings-hc-1366x768@100 | pass |
| visual | profile-hc-1366x768@100 | fail |
| a11y | axe profile-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport profile-hc-1366x768@100 | pass |
| layout | no clipped toolbar items profile-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring profile-hc-1366x768@100 | pass |
| visual | player-hc-1366x768@100 | pass |
| a11y | axe player-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport player-hc-1366x768@100 | pass |
| layout | no clipped toolbar items player-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring player-hc-1366x768@100 | pass |
| visual | gallery-mirage-1366x768@100 | pass |
| visual | gallery-light-1366x768@100 | pass |
| visual | gallery-hc-1366x768@100 | pass |
| harness | login (untested: not present in this build) | untested |
| harness | live (untested: not present in this build) | untested |
| harness | capture (untested: not present in this build) | untested |
| harness | image (untested: not present in this build) | untested |
| harness | documents (untested: not present in this build) | untested |
| driver | popout-dock-restore | pass |
| driver | undo-redo add title | pass |
| driver | undo-redo add transition | pass |
| driver | undo-redo clip volume | pass |
| driver | browser real OS clicks (menus + page pill + account + All bookmarks) | pass |
| taskbar | taskbar work area: window inside the display work area | pass |
| taskbar | taskbar work area: menus, popovers and toasts inside the visible window | pass |
| layout | uiScale 150 at 1366x768: layout checks | pass |
| visual | video-mirage-1366x768@150 | pass |
| layout | fixed elements inside viewport video-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items video-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring video-mirage-1366x768@150 | pass |
| visual | music-mirage-1366x768@150 | pass |
| layout | fixed elements inside viewport music-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items music-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring music-mirage-1366x768@150 | pass |
| visual | combined-mirage-1366x768@150 | pass |
| layout | fixed elements inside viewport combined-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items combined-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring combined-mirage-1366x768@150 | pass |
| visual | library-mirage-1366x768@150 | pass |
| layout | fixed elements inside viewport library-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items library-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring library-mirage-1366x768@150 | pass |
| visual | convert-mirage-1366x768@150 | pass |
| layout | fixed elements inside viewport convert-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items convert-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring convert-mirage-1366x768@150 | pass |
| visual | split-mirage-1366x768@150 | pass |
| layout | fixed elements inside viewport split-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items split-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring split-mirage-1366x768@150 | pass |
| visual | jobs-mirage-1366x768@150 | pass |
| layout | fixed elements inside viewport jobs-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items jobs-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring jobs-mirage-1366x768@150 | pass |
| visual | browser-mirage-1366x768@150 | pass |
| layout | fixed elements inside viewport browser-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items browser-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring browser-mirage-1366x768@150 | pass |
| visual | home-mirage-1366x768@150 | fail |
| layout | fixed elements inside viewport home-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items home-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring home-mirage-1366x768@150 | pass |
| visual | dialog-command-search-mirage-1366x768@150 | fail |
| layout | fixed elements inside viewport dialog-command-search-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items dialog-command-search-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-mirage-1366x768@150 | pass |
| visual | settings-mirage-1366x768@150 | fail |
| layout | fixed elements inside viewport settings-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items settings-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring settings-mirage-1366x768@150 | pass |
| visual | profile-mirage-1366x768@150 | fail |
| layout | fixed elements inside viewport profile-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items profile-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring profile-mirage-1366x768@150 | pass |
| visual | player-mirage-1366x768@150 | pass |
| layout | fixed elements inside viewport player-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items player-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring player-mirage-1366x768@150 | pass |
| visual | video-light-1366x768@150 | pass |
| layout | fixed elements inside viewport video-light-1366x768@150 | pass |
| layout | no clipped toolbar items video-light-1366x768@150 | pass |
| keyboard | controls named + focus ring video-light-1366x768@150 | pass |
| visual | music-light-1366x768@150 | pass |
| layout | fixed elements inside viewport music-light-1366x768@150 | pass |
| layout | no clipped toolbar items music-light-1366x768@150 | pass |
| keyboard | controls named + focus ring music-light-1366x768@150 | pass |
| visual | combined-light-1366x768@150 | pass |
| layout | fixed elements inside viewport combined-light-1366x768@150 | pass |
| layout | no clipped toolbar items combined-light-1366x768@150 | pass |
| keyboard | controls named + focus ring combined-light-1366x768@150 | pass |
| visual | library-light-1366x768@150 | pass |
| layout | fixed elements inside viewport library-light-1366x768@150 | pass |
| layout | no clipped toolbar items library-light-1366x768@150 | pass |
| keyboard | controls named + focus ring library-light-1366x768@150 | pass |
| visual | convert-light-1366x768@150 | pass |
| layout | fixed elements inside viewport convert-light-1366x768@150 | pass |
| layout | no clipped toolbar items convert-light-1366x768@150 | pass |
| keyboard | controls named + focus ring convert-light-1366x768@150 | pass |
| visual | split-light-1366x768@150 | pass |
| layout | fixed elements inside viewport split-light-1366x768@150 | pass |
| layout | no clipped toolbar items split-light-1366x768@150 | pass |
| keyboard | controls named + focus ring split-light-1366x768@150 | pass |
| visual | jobs-light-1366x768@150 | pass |
| layout | fixed elements inside viewport jobs-light-1366x768@150 | pass |
| layout | no clipped toolbar items jobs-light-1366x768@150 | pass |
| keyboard | controls named + focus ring jobs-light-1366x768@150 | pass |
| visual | browser-light-1366x768@150 | pass |
| layout | fixed elements inside viewport browser-light-1366x768@150 | pass |
| layout | no clipped toolbar items browser-light-1366x768@150 | pass |
| keyboard | controls named + focus ring browser-light-1366x768@150 | pass |
| visual | home-light-1366x768@150 | fail |
| layout | fixed elements inside viewport home-light-1366x768@150 | pass |
| layout | no clipped toolbar items home-light-1366x768@150 | pass |
| keyboard | controls named + focus ring home-light-1366x768@150 | pass |
| visual | dialog-command-search-light-1366x768@150 | fail |
| layout | fixed elements inside viewport dialog-command-search-light-1366x768@150 | pass |
| layout | no clipped toolbar items dialog-command-search-light-1366x768@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-light-1366x768@150 | pass |
| visual | settings-light-1366x768@150 | fail |
| layout | fixed elements inside viewport settings-light-1366x768@150 | pass |
| layout | no clipped toolbar items settings-light-1366x768@150 | pass |
| keyboard | controls named + focus ring settings-light-1366x768@150 | pass |
| visual | profile-light-1366x768@150 | fail |
| layout | fixed elements inside viewport profile-light-1366x768@150 | pass |
| layout | no clipped toolbar items profile-light-1366x768@150 | pass |
| keyboard | controls named + focus ring profile-light-1366x768@150 | pass |
| visual | player-light-1366x768@150 | pass |
| layout | fixed elements inside viewport player-light-1366x768@150 | pass |
| layout | no clipped toolbar items player-light-1366x768@150 | pass |
| keyboard | controls named + focus ring player-light-1366x768@150 | pass |
| visual | video-hc-1366x768@150 | pass |
| layout | fixed elements inside viewport video-hc-1366x768@150 | pass |
| layout | no clipped toolbar items video-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring video-hc-1366x768@150 | pass |
| visual | music-hc-1366x768@150 | pass |
| layout | fixed elements inside viewport music-hc-1366x768@150 | pass |
| layout | no clipped toolbar items music-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring music-hc-1366x768@150 | pass |
| visual | combined-hc-1366x768@150 | pass |
| layout | fixed elements inside viewport combined-hc-1366x768@150 | pass |
| layout | no clipped toolbar items combined-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring combined-hc-1366x768@150 | pass |
| visual | library-hc-1366x768@150 | pass |
| layout | fixed elements inside viewport library-hc-1366x768@150 | pass |
| layout | no clipped toolbar items library-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring library-hc-1366x768@150 | pass |
| visual | convert-hc-1366x768@150 | pass |
| layout | fixed elements inside viewport convert-hc-1366x768@150 | pass |
| layout | no clipped toolbar items convert-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring convert-hc-1366x768@150 | pass |
| visual | split-hc-1366x768@150 | pass |
| layout | fixed elements inside viewport split-hc-1366x768@150 | pass |
| layout | no clipped toolbar items split-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring split-hc-1366x768@150 | pass |
| visual | jobs-hc-1366x768@150 | pass |
| layout | fixed elements inside viewport jobs-hc-1366x768@150 | pass |
| layout | no clipped toolbar items jobs-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring jobs-hc-1366x768@150 | pass |
| visual | browser-hc-1366x768@150 | pass |
| layout | fixed elements inside viewport browser-hc-1366x768@150 | pass |
| layout | no clipped toolbar items browser-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring browser-hc-1366x768@150 | pass |
| visual | home-hc-1366x768@150 | fail |
| layout | fixed elements inside viewport home-hc-1366x768@150 | pass |
| layout | no clipped toolbar items home-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring home-hc-1366x768@150 | pass |
| visual | dialog-command-search-hc-1366x768@150 | fail |
| layout | fixed elements inside viewport dialog-command-search-hc-1366x768@150 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-1366x768@150 | pass |
| visual | settings-hc-1366x768@150 | fail |
| layout | fixed elements inside viewport settings-hc-1366x768@150 | pass |
| layout | no clipped toolbar items settings-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring settings-hc-1366x768@150 | pass |
| visual | profile-hc-1366x768@150 | fail |
| layout | fixed elements inside viewport profile-hc-1366x768@150 | pass |
| layout | no clipped toolbar items profile-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring profile-hc-1366x768@150 | pass |
| visual | player-hc-1366x768@150 | pass |
| layout | fixed elements inside viewport player-hc-1366x768@150 | pass |
| layout | no clipped toolbar items player-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring player-hc-1366x768@150 | pass |
| visual | gallery-mirage-1366x768@150 | pass |
| visual | gallery-light-1366x768@150 | pass |
| visual | gallery-hc-1366x768@150 | pass |
| visual | video-mirage-1920x1080@100 | pass |
| a11y | axe video-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport video-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items video-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring video-mirage-1920x1080@100 | pass |
| visual | music-mirage-1920x1080@100 | pass |
| a11y | axe music-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport music-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items music-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring music-mirage-1920x1080@100 | pass |
| visual | combined-mirage-1920x1080@100 | pass |
| a11y | axe combined-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport combined-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items combined-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring combined-mirage-1920x1080@100 | pass |
| visual | library-mirage-1920x1080@100 | pass |
| a11y | axe library-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport library-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items library-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring library-mirage-1920x1080@100 | pass |
| visual | convert-mirage-1920x1080@100 | pass |
| a11y | axe convert-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport convert-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items convert-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring convert-mirage-1920x1080@100 | pass |
| visual | split-mirage-1920x1080@100 | pass |
| a11y | axe split-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport split-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items split-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring split-mirage-1920x1080@100 | pass |
| visual | jobs-mirage-1920x1080@100 | pass |
| a11y | axe jobs-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport jobs-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items jobs-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring jobs-mirage-1920x1080@100 | pass |
| visual | browser-mirage-1920x1080@100 | pass |
| a11y | axe browser-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport browser-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items browser-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring browser-mirage-1920x1080@100 | pass |
| visual | home-mirage-1920x1080@100 | fail |
| a11y | axe home-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport home-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items home-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring home-mirage-1920x1080@100 | pass |
| visual | dialog-command-search-mirage-1920x1080@100 | pass |
| a11y | axe dialog-command-search-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items dialog-command-search-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-mirage-1920x1080@100 | pass |
| visual | settings-mirage-1920x1080@100 | pass |
| a11y | axe settings-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport settings-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items settings-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring settings-mirage-1920x1080@100 | pass |
| visual | profile-mirage-1920x1080@100 | pass |
| a11y | axe profile-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport profile-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items profile-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring profile-mirage-1920x1080@100 | pass |
| visual | player-mirage-1920x1080@100 | pass |
| a11y | axe player-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport player-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items player-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring player-mirage-1920x1080@100 | pass |
| visual | video-light-1920x1080@100 | pass |
| a11y | axe video-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport video-light-1920x1080@100 | pass |
| layout | no clipped toolbar items video-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring video-light-1920x1080@100 | pass |
| visual | music-light-1920x1080@100 | pass |
| a11y | axe music-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport music-light-1920x1080@100 | pass |
| layout | no clipped toolbar items music-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring music-light-1920x1080@100 | pass |
| visual | combined-light-1920x1080@100 | pass |
| a11y | axe combined-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport combined-light-1920x1080@100 | pass |
| layout | no clipped toolbar items combined-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring combined-light-1920x1080@100 | pass |
| visual | library-light-1920x1080@100 | pass |
| a11y | axe library-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport library-light-1920x1080@100 | pass |
| layout | no clipped toolbar items library-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring library-light-1920x1080@100 | pass |
| visual | convert-light-1920x1080@100 | pass |
| a11y | axe convert-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport convert-light-1920x1080@100 | pass |
| layout | no clipped toolbar items convert-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring convert-light-1920x1080@100 | pass |
| visual | split-light-1920x1080@100 | pass |
| a11y | axe split-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport split-light-1920x1080@100 | pass |
| layout | no clipped toolbar items split-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring split-light-1920x1080@100 | pass |
| visual | jobs-light-1920x1080@100 | pass |
| a11y | axe jobs-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport jobs-light-1920x1080@100 | pass |
| layout | no clipped toolbar items jobs-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring jobs-light-1920x1080@100 | pass |
| visual | browser-light-1920x1080@100 | pass |
| a11y | axe browser-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport browser-light-1920x1080@100 | pass |
| layout | no clipped toolbar items browser-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring browser-light-1920x1080@100 | pass |
| visual | home-light-1920x1080@100 | fail |
| a11y | axe home-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport home-light-1920x1080@100 | pass |
| layout | no clipped toolbar items home-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring home-light-1920x1080@100 | pass |
| visual | dialog-command-search-light-1920x1080@100 | pass |
| a11y | axe dialog-command-search-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-light-1920x1080@100 | pass |
| layout | no clipped toolbar items dialog-command-search-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-light-1920x1080@100 | pass |
| visual | settings-light-1920x1080@100 | pass |
| a11y | axe settings-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport settings-light-1920x1080@100 | pass |
| layout | no clipped toolbar items settings-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring settings-light-1920x1080@100 | pass |
| visual | profile-light-1920x1080@100 | pass |
| a11y | axe profile-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport profile-light-1920x1080@100 | pass |
| layout | no clipped toolbar items profile-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring profile-light-1920x1080@100 | pass |
| visual | player-light-1920x1080@100 | pass |
| a11y | axe player-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport player-light-1920x1080@100 | pass |
| layout | no clipped toolbar items player-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring player-light-1920x1080@100 | pass |
| visual | video-hc-1920x1080@100 | pass |
| a11y | axe video-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport video-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items video-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring video-hc-1920x1080@100 | pass |
| visual | music-hc-1920x1080@100 | pass |
| a11y | axe music-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport music-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items music-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring music-hc-1920x1080@100 | pass |
| visual | combined-hc-1920x1080@100 | pass |
| a11y | axe combined-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport combined-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items combined-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring combined-hc-1920x1080@100 | pass |
| visual | library-hc-1920x1080@100 | pass |
| a11y | axe library-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport library-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items library-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring library-hc-1920x1080@100 | pass |
| visual | convert-hc-1920x1080@100 | pass |
| a11y | axe convert-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport convert-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items convert-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring convert-hc-1920x1080@100 | pass |
| visual | split-hc-1920x1080@100 | pass |
| a11y | axe split-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport split-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items split-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring split-hc-1920x1080@100 | pass |
| visual | jobs-hc-1920x1080@100 | pass |
| a11y | axe jobs-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport jobs-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items jobs-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring jobs-hc-1920x1080@100 | pass |
| visual | browser-hc-1920x1080@100 | pass |
| a11y | axe browser-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport browser-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items browser-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring browser-hc-1920x1080@100 | pass |
| visual | home-hc-1920x1080@100 | fail |
| a11y | axe home-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport home-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items home-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring home-hc-1920x1080@100 | pass |
| visual | dialog-command-search-hc-1920x1080@100 | pass |
| a11y | axe dialog-command-search-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-1920x1080@100 | pass |
| visual | settings-hc-1920x1080@100 | pass |
| a11y | axe settings-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport settings-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items settings-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring settings-hc-1920x1080@100 | pass |
| visual | profile-hc-1920x1080@100 | pass |
| a11y | axe profile-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport profile-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items profile-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring profile-hc-1920x1080@100 | pass |
| visual | player-hc-1920x1080@100 | pass |
| a11y | axe player-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport player-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items player-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring player-hc-1920x1080@100 | pass |
| visual | gallery-mirage-1920x1080@100 | pass |
| visual | gallery-light-1920x1080@100 | pass |
| visual | gallery-hc-1920x1080@100 | pass |
| visual | video-mirage-1920x1080@150 | pass |
| layout | fixed elements inside viewport video-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items video-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring video-mirage-1920x1080@150 | pass |
| visual | music-mirage-1920x1080@150 | pass |
| layout | fixed elements inside viewport music-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items music-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring music-mirage-1920x1080@150 | pass |
| visual | combined-mirage-1920x1080@150 | pass |
| layout | fixed elements inside viewport combined-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items combined-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring combined-mirage-1920x1080@150 | pass |
| visual | library-mirage-1920x1080@150 | pass |
| layout | fixed elements inside viewport library-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items library-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring library-mirage-1920x1080@150 | pass |
| visual | convert-mirage-1920x1080@150 | pass |
| layout | fixed elements inside viewport convert-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items convert-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring convert-mirage-1920x1080@150 | pass |
| visual | split-mirage-1920x1080@150 | pass |
| layout | fixed elements inside viewport split-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items split-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring split-mirage-1920x1080@150 | pass |
| visual | jobs-mirage-1920x1080@150 | pass |
| layout | fixed elements inside viewport jobs-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items jobs-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring jobs-mirage-1920x1080@150 | pass |
| visual | browser-mirage-1920x1080@150 | pass |
| layout | fixed elements inside viewport browser-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items browser-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring browser-mirage-1920x1080@150 | pass |
| visual | home-mirage-1920x1080@150 | fail |
| layout | fixed elements inside viewport home-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items home-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring home-mirage-1920x1080@150 | pass |
| visual | dialog-command-search-mirage-1920x1080@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items dialog-command-search-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-mirage-1920x1080@150 | pass |
| visual | settings-mirage-1920x1080@150 | pass |
| layout | fixed elements inside viewport settings-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items settings-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring settings-mirage-1920x1080@150 | pass |
| visual | profile-mirage-1920x1080@150 | pass |
| layout | fixed elements inside viewport profile-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items profile-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring profile-mirage-1920x1080@150 | pass |
| visual | player-mirage-1920x1080@150 | pass |
| layout | fixed elements inside viewport player-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items player-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring player-mirage-1920x1080@150 | pass |
| visual | video-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport video-light-1920x1080@150 | pass |
| layout | no clipped toolbar items video-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring video-light-1920x1080@150 | pass |
| visual | music-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport music-light-1920x1080@150 | pass |
| layout | no clipped toolbar items music-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring music-light-1920x1080@150 | pass |
| visual | combined-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport combined-light-1920x1080@150 | pass |
| layout | no clipped toolbar items combined-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring combined-light-1920x1080@150 | pass |
| visual | library-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport library-light-1920x1080@150 | pass |
| layout | no clipped toolbar items library-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring library-light-1920x1080@150 | pass |
| visual | convert-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport convert-light-1920x1080@150 | pass |
| layout | no clipped toolbar items convert-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring convert-light-1920x1080@150 | pass |
| visual | split-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport split-light-1920x1080@150 | pass |
| layout | no clipped toolbar items split-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring split-light-1920x1080@150 | pass |
| visual | jobs-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport jobs-light-1920x1080@150 | pass |
| layout | no clipped toolbar items jobs-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring jobs-light-1920x1080@150 | pass |
| visual | browser-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport browser-light-1920x1080@150 | pass |
| layout | no clipped toolbar items browser-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring browser-light-1920x1080@150 | pass |
| visual | home-light-1920x1080@150 | fail |
| layout | fixed elements inside viewport home-light-1920x1080@150 | pass |
| layout | no clipped toolbar items home-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring home-light-1920x1080@150 | pass |
| visual | dialog-command-search-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-light-1920x1080@150 | pass |
| layout | no clipped toolbar items dialog-command-search-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-light-1920x1080@150 | pass |
| visual | settings-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport settings-light-1920x1080@150 | pass |
| layout | no clipped toolbar items settings-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring settings-light-1920x1080@150 | pass |
| visual | profile-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport profile-light-1920x1080@150 | pass |
| layout | no clipped toolbar items profile-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring profile-light-1920x1080@150 | pass |
| visual | player-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport player-light-1920x1080@150 | pass |
| layout | no clipped toolbar items player-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring player-light-1920x1080@150 | pass |
| visual | video-hc-1920x1080@150 | pass |
| layout | fixed elements inside viewport video-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items video-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring video-hc-1920x1080@150 | pass |
| visual | music-hc-1920x1080@150 | pass |
| layout | fixed elements inside viewport music-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items music-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring music-hc-1920x1080@150 | pass |
| visual | combined-hc-1920x1080@150 | pass |
| layout | fixed elements inside viewport combined-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items combined-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring combined-hc-1920x1080@150 | pass |
| visual | library-hc-1920x1080@150 | pass |
| layout | fixed elements inside viewport library-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items library-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring library-hc-1920x1080@150 | pass |
| visual | convert-hc-1920x1080@150 | pass |
| layout | fixed elements inside viewport convert-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items convert-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring convert-hc-1920x1080@150 | pass |
| visual | split-hc-1920x1080@150 | pass |
| layout | fixed elements inside viewport split-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items split-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring split-hc-1920x1080@150 | pass |
| visual | jobs-hc-1920x1080@150 | pass |
| layout | fixed elements inside viewport jobs-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items jobs-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring jobs-hc-1920x1080@150 | pass |
| visual | browser-hc-1920x1080@150 | pass |
| layout | fixed elements inside viewport browser-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items browser-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring browser-hc-1920x1080@150 | pass |
| visual | home-hc-1920x1080@150 | fail |
| layout | fixed elements inside viewport home-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items home-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring home-hc-1920x1080@150 | pass |
| visual | dialog-command-search-hc-1920x1080@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-1920x1080@150 | pass |
| visual | settings-hc-1920x1080@150 | pass |
| layout | fixed elements inside viewport settings-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items settings-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring settings-hc-1920x1080@150 | pass |
| visual | profile-hc-1920x1080@150 | pass |
| layout | fixed elements inside viewport profile-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items profile-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring profile-hc-1920x1080@150 | pass |
| visual | player-hc-1920x1080@150 | pass |
| layout | fixed elements inside viewport player-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items player-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring player-hc-1920x1080@150 | pass |
| visual | gallery-mirage-1920x1080@150 | pass |
| visual | gallery-light-1920x1080@150 | pass |
| visual | gallery-hc-1920x1080@150 | pass |

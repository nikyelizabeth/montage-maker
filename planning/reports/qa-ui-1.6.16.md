# qa:ui report 1.6.16

Date: 2026-11-20
Result: FAIL (release blocked)
Checks: 2873 | pass 2816 | fail 52 | untested 5 | blocking 20
Mode: full (nightly matrix)
Test window mode: desktop
Focus log: 116 events (suppress 0, steal 3, reveal 49, moved to desktop 25)

## Failures and untested

| Severity | Status | Stage | Check | Detail |
|---|---|---|---|---|
| high | fail | visual | video-studio-1366x768@100 | 5.78% of pixels differ (limit 2%) (region x25-1348 y233-586) |
| high | fail | visual | video-hardware-1366x768@100 | 10.03% of pixels differ (limit 2%) (region x25-1348 y233-586) |
| high | fail | visual | video-gray-1366x768@100 | 9.96% of pixels differ (limit 2%) (region x25-1348 y233-586) |
| high | fail | visual | video-pink-1366x768@100 | 10.05% of pixels differ (limit 2%) (region x25-1348 y233-586) |
| high | fail | visual | video-hc-light-1366x768@100 | 8.86% of pixels differ (limit 2%) (region x25-1348 y233-586) |
| high | fail | visual | video-studio-1366x768@150 | 5.25% of pixels differ (limit 2%) (region x37-2022 y0-879) |
| high | fail | visual | video-hardware-1366x768@150 | 9.81% of pixels differ (limit 2%) (region x37-2022 y0-879) |
| high | fail | visual | video-gray-1366x768@150 | 9.73% of pixels differ (limit 2%) (region x37-2022 y0-879) |
| high | fail | visual | video-pink-1366x768@150 | 9.83% of pixels differ (limit 2%) (region x37-2022 y0-879) |
| high | fail | visual | video-hc-light-1366x768@150 | 8.63% of pixels differ (limit 2%) (region x37-2022 y0-879) |
| high | fail | visual | video-studio-1920x1080@100 | 2.96% of pixels differ (limit 2%) (region x25-1902 y233-898) |
| high | fail | visual | video-hardware-1920x1080@100 | 5.30% of pixels differ (limit 2%) (region x25-1902 y233-898) |
| high | fail | visual | video-gray-1920x1080@100 | 5.25% of pixels differ (limit 2%) (region x25-1902 y233-898) |
| high | fail | visual | video-pink-1920x1080@100 | 5.31% of pixels differ (limit 2%) (region x25-1902 y233-898) |
| high | fail | visual | video-hc-light-1920x1080@100 | 4.70% of pixels differ (limit 2%) (region x25-1902 y233-898) |
| high | fail | visual | video-studio-1920x1080@150 | 2.69% of pixels differ (limit 2%) (region x37-2853 y0-1347) |
| high | fail | visual | video-hardware-1920x1080@150 | 5.13% of pixels differ (limit 2%) (region x37-2853 y0-1347) |
| high | fail | visual | video-gray-1920x1080@150 | 5.08% of pixels differ (limit 2%) (region x37-2853 y0-1347) |
| high | fail | visual | video-pink-1920x1080@150 | 5.14% of pixels differ (limit 2%) (region x37-2853 y0-1347) |
| high | fail | visual | video-hc-light-1920x1080@150 | 4.53% of pixels differ (limit 2%) (region x37-2853 y0-1347) |
| medium | fail | visual | gallery-mirage-1366x768@100 | 0.20% of pixels differ (limit 0.2%) (region x16-1362 y129-647) |
| medium | fail | visual | gallery-studio-1366x768@100 | 0.25% of pixels differ (limit 0.2%) (region x16-1362 y129-647) |
| medium | fail | visual | gallery-hardware-1366x768@100 | 0.26% of pixels differ (limit 0.2%) (region x16-1362 y129-647) |
| medium | fail | visual | gallery-gray-1366x768@100 | 0.25% of pixels differ (limit 0.2%) (region x16-1362 y129-647) |
| medium | fail | visual | gallery-pink-1366x768@100 | 0.25% of pixels differ (limit 0.2%) (region x16-1362 y129-647) |
| medium | fail | visual | gallery-hc-1366x768@100 | 0.21% of pixels differ (limit 0.2%) (region x16-1362 y129-647) |
| medium | fail | visual | gallery-hc-light-1366x768@100 | 0.24% of pixels differ (limit 0.2%) (region x17-1362 y129-647) |
| medium | untested | harness | login (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | live (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | capture (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | image (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | documents (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | fail | visual | gallery-hc-light-1920x1080@100 | 1.72% of pixels differ (limit 0.2%) (region x16-1916 y90-1056) |
| medium | fail | visual | video-mirage-3440x1440@100 | 0.69% of pixels differ (limit 0.2%) (region x476-3422 y233-1258) |
| medium | fail | visual | video-studio-3440x1440@100 | 0.25% of pixels differ (limit 0.2%) (region x476-3422 y233-1258) |
| medium | fail | visual | video-hardware-3440x1440@100 | 0.70% of pixels differ (limit 0.2%) (region x476-3422 y233-1258) |
| medium | fail | visual | video-light-3440x1440@100 | 0.69% of pixels differ (limit 0.2%) (region x476-3422 y233-1258) |
| medium | fail | visual | video-gray-3440x1440@100 | 0.70% of pixels differ (limit 0.2%) (region x476-3422 y233-1258) |
| medium | fail | visual | video-pink-3440x1440@100 | 0.70% of pixels differ (limit 0.2%) (region x476-3422 y233-1258) |
| medium | fail | visual | video-hc-3440x1440@100 | 0.70% of pixels differ (limit 0.2%) (region x476-3422 y233-1258) |
| medium | fail | visual | video-hc-light-3440x1440@100 | 0.70% of pixels differ (limit 0.2%) (region x476-3422 y233-1258) |
| medium | fail | visual | gallery-mirage-3440x1440@100 | 0.21% of pixels differ (limit 0.2%) (region x16-3436 y97-1364) |
| medium | fail | visual | gallery-studio-3440x1440@100 | 0.21% of pixels differ (limit 0.2%) (region x16-3436 y97-1364) |
| medium | fail | visual | gallery-hardware-3440x1440@100 | 0.21% of pixels differ (limit 0.2%) (region x16-3436 y97-1364) |
| medium | fail | visual | gallery-light-3440x1440@100 | 0.20% of pixels differ (limit 0.2%) (region x16-3436 y97-1364) |
| medium | fail | visual | gallery-gray-3440x1440@100 | 0.21% of pixels differ (limit 0.2%) (region x16-3436 y97-1364) |
| medium | fail | visual | gallery-pink-3440x1440@100 | 0.21% of pixels differ (limit 0.2%) (region x16-3436 y97-1364) |
| medium | fail | visual | gallery-hc-3440x1440@100 | 0.21% of pixels differ (limit 0.2%) (region x16-3436 y97-1364) |
| medium | fail | visual | gallery-hc-light-3440x1440@100 | 0.20% of pixels differ (limit 0.2%) (region x16-3436 y97-1364) |
| medium | fail | visual | video-mirage-3440x1440@150 | 0.75% of pixels differ (limit 0.2%) (region x712-5133 y0-1887) |
| medium | fail | visual | video-studio-3440x1440@150 | 0.25% of pixels differ (limit 0.2%) (region x712-5133 y0-1887) |
| medium | fail | visual | video-hardware-3440x1440@150 | 0.74% of pixels differ (limit 0.2%) (region x712-5133 y0-1887) |
| medium | fail | visual | video-light-3440x1440@150 | 0.74% of pixels differ (limit 0.2%) (region x712-5133 y0-1887) |
| medium | fail | visual | video-gray-3440x1440@150 | 0.74% of pixels differ (limit 0.2%) (region x712-5133 y0-1887) |
| medium | fail | visual | video-pink-3440x1440@150 | 0.74% of pixels differ (limit 0.2%) (region x712-5133 y0-1887) |
| medium | fail | visual | video-hc-3440x1440@150 | 0.75% of pixels differ (limit 0.2%) (region x712-5133 y0-1887) |
| medium | fail | visual | video-hc-light-3440x1440@150 | 0.75% of pixels differ (limit 0.2%) (region x712-5133 y0-1887) |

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
| visual | home-mirage-1366x768@100 | pass |
| a11y | axe home-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport home-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items home-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring home-mirage-1366x768@100 | pass |
| visual | dialog-command-search-mirage-1366x768@100 | pass |
| a11y | axe dialog-command-search-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items dialog-command-search-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-mirage-1366x768@100 | pass |
| visual | settings-mirage-1366x768@100 | pass |
| a11y | axe settings-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport settings-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items settings-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring settings-mirage-1366x768@100 | pass |
| visual | profile-mirage-1366x768@100 | pass |
| a11y | axe profile-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport profile-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items profile-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring profile-mirage-1366x768@100 | pass |
| visual | player-mirage-1366x768@100 | pass |
| a11y | axe player-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport player-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items player-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring player-mirage-1366x768@100 | pass |
| visual | video-studio-1366x768@100 | fail |
| a11y | axe video-studio-1366x768@100 | pass |
| layout | fixed elements inside viewport video-studio-1366x768@100 | pass |
| layout | no clipped toolbar items video-studio-1366x768@100 | pass |
| keyboard | controls named + focus ring video-studio-1366x768@100 | pass |
| visual | music-studio-1366x768@100 | pass |
| a11y | axe music-studio-1366x768@100 | pass |
| layout | fixed elements inside viewport music-studio-1366x768@100 | pass |
| layout | no clipped toolbar items music-studio-1366x768@100 | pass |
| keyboard | controls named + focus ring music-studio-1366x768@100 | pass |
| visual | combined-studio-1366x768@100 | pass |
| a11y | axe combined-studio-1366x768@100 | pass |
| layout | fixed elements inside viewport combined-studio-1366x768@100 | pass |
| layout | no clipped toolbar items combined-studio-1366x768@100 | pass |
| keyboard | controls named + focus ring combined-studio-1366x768@100 | pass |
| visual | library-studio-1366x768@100 | pass |
| a11y | axe library-studio-1366x768@100 | pass |
| layout | fixed elements inside viewport library-studio-1366x768@100 | pass |
| layout | no clipped toolbar items library-studio-1366x768@100 | pass |
| keyboard | controls named + focus ring library-studio-1366x768@100 | pass |
| visual | convert-studio-1366x768@100 | pass |
| a11y | axe convert-studio-1366x768@100 | pass |
| layout | fixed elements inside viewport convert-studio-1366x768@100 | pass |
| layout | no clipped toolbar items convert-studio-1366x768@100 | pass |
| keyboard | controls named + focus ring convert-studio-1366x768@100 | pass |
| visual | split-studio-1366x768@100 | pass |
| a11y | axe split-studio-1366x768@100 | pass |
| layout | fixed elements inside viewport split-studio-1366x768@100 | pass |
| layout | no clipped toolbar items split-studio-1366x768@100 | pass |
| keyboard | controls named + focus ring split-studio-1366x768@100 | pass |
| visual | jobs-studio-1366x768@100 | pass |
| a11y | axe jobs-studio-1366x768@100 | pass |
| layout | fixed elements inside viewport jobs-studio-1366x768@100 | pass |
| layout | no clipped toolbar items jobs-studio-1366x768@100 | pass |
| keyboard | controls named + focus ring jobs-studio-1366x768@100 | pass |
| visual | browser-studio-1366x768@100 | pass |
| a11y | axe browser-studio-1366x768@100 | pass |
| layout | fixed elements inside viewport browser-studio-1366x768@100 | pass |
| layout | no clipped toolbar items browser-studio-1366x768@100 | pass |
| keyboard | controls named + focus ring browser-studio-1366x768@100 | pass |
| visual | home-studio-1366x768@100 | pass |
| a11y | axe home-studio-1366x768@100 | pass |
| layout | fixed elements inside viewport home-studio-1366x768@100 | pass |
| layout | no clipped toolbar items home-studio-1366x768@100 | pass |
| keyboard | controls named + focus ring home-studio-1366x768@100 | pass |
| visual | dialog-command-search-studio-1366x768@100 | pass |
| a11y | axe dialog-command-search-studio-1366x768@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-studio-1366x768@100 | pass |
| layout | no clipped toolbar items dialog-command-search-studio-1366x768@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-studio-1366x768@100 | pass |
| visual | settings-studio-1366x768@100 | pass |
| a11y | axe settings-studio-1366x768@100 | pass |
| layout | fixed elements inside viewport settings-studio-1366x768@100 | pass |
| layout | no clipped toolbar items settings-studio-1366x768@100 | pass |
| keyboard | controls named + focus ring settings-studio-1366x768@100 | pass |
| visual | profile-studio-1366x768@100 | pass |
| a11y | axe profile-studio-1366x768@100 | pass |
| layout | fixed elements inside viewport profile-studio-1366x768@100 | pass |
| layout | no clipped toolbar items profile-studio-1366x768@100 | pass |
| keyboard | controls named + focus ring profile-studio-1366x768@100 | pass |
| visual | player-studio-1366x768@100 | pass |
| a11y | axe player-studio-1366x768@100 | pass |
| layout | fixed elements inside viewport player-studio-1366x768@100 | pass |
| layout | no clipped toolbar items player-studio-1366x768@100 | pass |
| keyboard | controls named + focus ring player-studio-1366x768@100 | pass |
| visual | video-hardware-1366x768@100 | fail |
| a11y | axe video-hardware-1366x768@100 | pass |
| layout | fixed elements inside viewport video-hardware-1366x768@100 | pass |
| layout | no clipped toolbar items video-hardware-1366x768@100 | pass |
| keyboard | controls named + focus ring video-hardware-1366x768@100 | pass |
| visual | music-hardware-1366x768@100 | pass |
| a11y | axe music-hardware-1366x768@100 | pass |
| layout | fixed elements inside viewport music-hardware-1366x768@100 | pass |
| layout | no clipped toolbar items music-hardware-1366x768@100 | pass |
| keyboard | controls named + focus ring music-hardware-1366x768@100 | pass |
| visual | combined-hardware-1366x768@100 | pass |
| a11y | axe combined-hardware-1366x768@100 | pass |
| layout | fixed elements inside viewport combined-hardware-1366x768@100 | pass |
| layout | no clipped toolbar items combined-hardware-1366x768@100 | pass |
| keyboard | controls named + focus ring combined-hardware-1366x768@100 | pass |
| visual | library-hardware-1366x768@100 | pass |
| a11y | axe library-hardware-1366x768@100 | pass |
| layout | fixed elements inside viewport library-hardware-1366x768@100 | pass |
| layout | no clipped toolbar items library-hardware-1366x768@100 | pass |
| keyboard | controls named + focus ring library-hardware-1366x768@100 | pass |
| visual | convert-hardware-1366x768@100 | pass |
| a11y | axe convert-hardware-1366x768@100 | pass |
| layout | fixed elements inside viewport convert-hardware-1366x768@100 | pass |
| layout | no clipped toolbar items convert-hardware-1366x768@100 | pass |
| keyboard | controls named + focus ring convert-hardware-1366x768@100 | pass |
| visual | split-hardware-1366x768@100 | pass |
| a11y | axe split-hardware-1366x768@100 | pass |
| layout | fixed elements inside viewport split-hardware-1366x768@100 | pass |
| layout | no clipped toolbar items split-hardware-1366x768@100 | pass |
| keyboard | controls named + focus ring split-hardware-1366x768@100 | pass |
| visual | jobs-hardware-1366x768@100 | pass |
| a11y | axe jobs-hardware-1366x768@100 | pass |
| layout | fixed elements inside viewport jobs-hardware-1366x768@100 | pass |
| layout | no clipped toolbar items jobs-hardware-1366x768@100 | pass |
| keyboard | controls named + focus ring jobs-hardware-1366x768@100 | pass |
| visual | browser-hardware-1366x768@100 | pass |
| a11y | axe browser-hardware-1366x768@100 | pass |
| layout | fixed elements inside viewport browser-hardware-1366x768@100 | pass |
| layout | no clipped toolbar items browser-hardware-1366x768@100 | pass |
| keyboard | controls named + focus ring browser-hardware-1366x768@100 | pass |
| visual | home-hardware-1366x768@100 | pass |
| a11y | axe home-hardware-1366x768@100 | pass |
| layout | fixed elements inside viewport home-hardware-1366x768@100 | pass |
| layout | no clipped toolbar items home-hardware-1366x768@100 | pass |
| keyboard | controls named + focus ring home-hardware-1366x768@100 | pass |
| visual | dialog-command-search-hardware-1366x768@100 | pass |
| a11y | axe dialog-command-search-hardware-1366x768@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-hardware-1366x768@100 | pass |
| layout | no clipped toolbar items dialog-command-search-hardware-1366x768@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-hardware-1366x768@100 | pass |
| visual | settings-hardware-1366x768@100 | pass |
| a11y | axe settings-hardware-1366x768@100 | pass |
| layout | fixed elements inside viewport settings-hardware-1366x768@100 | pass |
| layout | no clipped toolbar items settings-hardware-1366x768@100 | pass |
| keyboard | controls named + focus ring settings-hardware-1366x768@100 | pass |
| visual | profile-hardware-1366x768@100 | pass |
| a11y | axe profile-hardware-1366x768@100 | pass |
| layout | fixed elements inside viewport profile-hardware-1366x768@100 | pass |
| layout | no clipped toolbar items profile-hardware-1366x768@100 | pass |
| keyboard | controls named + focus ring profile-hardware-1366x768@100 | pass |
| visual | player-hardware-1366x768@100 | pass |
| a11y | axe player-hardware-1366x768@100 | pass |
| layout | fixed elements inside viewport player-hardware-1366x768@100 | pass |
| layout | no clipped toolbar items player-hardware-1366x768@100 | pass |
| keyboard | controls named + focus ring player-hardware-1366x768@100 | pass |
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
| visual | home-light-1366x768@100 | pass |
| a11y | axe home-light-1366x768@100 | pass |
| layout | fixed elements inside viewport home-light-1366x768@100 | pass |
| layout | no clipped toolbar items home-light-1366x768@100 | pass |
| keyboard | controls named + focus ring home-light-1366x768@100 | pass |
| visual | dialog-command-search-light-1366x768@100 | pass |
| a11y | axe dialog-command-search-light-1366x768@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-light-1366x768@100 | pass |
| layout | no clipped toolbar items dialog-command-search-light-1366x768@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-light-1366x768@100 | pass |
| visual | settings-light-1366x768@100 | pass |
| a11y | axe settings-light-1366x768@100 | pass |
| layout | fixed elements inside viewport settings-light-1366x768@100 | pass |
| layout | no clipped toolbar items settings-light-1366x768@100 | pass |
| keyboard | controls named + focus ring settings-light-1366x768@100 | pass |
| visual | profile-light-1366x768@100 | pass |
| a11y | axe profile-light-1366x768@100 | pass |
| layout | fixed elements inside viewport profile-light-1366x768@100 | pass |
| layout | no clipped toolbar items profile-light-1366x768@100 | pass |
| keyboard | controls named + focus ring profile-light-1366x768@100 | pass |
| visual | player-light-1366x768@100 | pass |
| a11y | axe player-light-1366x768@100 | pass |
| layout | fixed elements inside viewport player-light-1366x768@100 | pass |
| layout | no clipped toolbar items player-light-1366x768@100 | pass |
| keyboard | controls named + focus ring player-light-1366x768@100 | pass |
| visual | video-gray-1366x768@100 | fail |
| a11y | axe video-gray-1366x768@100 | pass |
| layout | fixed elements inside viewport video-gray-1366x768@100 | pass |
| layout | no clipped toolbar items video-gray-1366x768@100 | pass |
| keyboard | controls named + focus ring video-gray-1366x768@100 | pass |
| visual | music-gray-1366x768@100 | pass |
| a11y | axe music-gray-1366x768@100 | pass |
| layout | fixed elements inside viewport music-gray-1366x768@100 | pass |
| layout | no clipped toolbar items music-gray-1366x768@100 | pass |
| keyboard | controls named + focus ring music-gray-1366x768@100 | pass |
| visual | combined-gray-1366x768@100 | pass |
| a11y | axe combined-gray-1366x768@100 | pass |
| layout | fixed elements inside viewport combined-gray-1366x768@100 | pass |
| layout | no clipped toolbar items combined-gray-1366x768@100 | pass |
| keyboard | controls named + focus ring combined-gray-1366x768@100 | pass |
| visual | library-gray-1366x768@100 | pass |
| a11y | axe library-gray-1366x768@100 | pass |
| layout | fixed elements inside viewport library-gray-1366x768@100 | pass |
| layout | no clipped toolbar items library-gray-1366x768@100 | pass |
| keyboard | controls named + focus ring library-gray-1366x768@100 | pass |
| visual | convert-gray-1366x768@100 | pass |
| a11y | axe convert-gray-1366x768@100 | pass |
| layout | fixed elements inside viewport convert-gray-1366x768@100 | pass |
| layout | no clipped toolbar items convert-gray-1366x768@100 | pass |
| keyboard | controls named + focus ring convert-gray-1366x768@100 | pass |
| visual | split-gray-1366x768@100 | pass |
| a11y | axe split-gray-1366x768@100 | pass |
| layout | fixed elements inside viewport split-gray-1366x768@100 | pass |
| layout | no clipped toolbar items split-gray-1366x768@100 | pass |
| keyboard | controls named + focus ring split-gray-1366x768@100 | pass |
| visual | jobs-gray-1366x768@100 | pass |
| a11y | axe jobs-gray-1366x768@100 | pass |
| layout | fixed elements inside viewport jobs-gray-1366x768@100 | pass |
| layout | no clipped toolbar items jobs-gray-1366x768@100 | pass |
| keyboard | controls named + focus ring jobs-gray-1366x768@100 | pass |
| visual | browser-gray-1366x768@100 | pass |
| a11y | axe browser-gray-1366x768@100 | pass |
| layout | fixed elements inside viewport browser-gray-1366x768@100 | pass |
| layout | no clipped toolbar items browser-gray-1366x768@100 | pass |
| keyboard | controls named + focus ring browser-gray-1366x768@100 | pass |
| visual | home-gray-1366x768@100 | pass |
| a11y | axe home-gray-1366x768@100 | pass |
| layout | fixed elements inside viewport home-gray-1366x768@100 | pass |
| layout | no clipped toolbar items home-gray-1366x768@100 | pass |
| keyboard | controls named + focus ring home-gray-1366x768@100 | pass |
| visual | dialog-command-search-gray-1366x768@100 | pass |
| a11y | axe dialog-command-search-gray-1366x768@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-gray-1366x768@100 | pass |
| layout | no clipped toolbar items dialog-command-search-gray-1366x768@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-gray-1366x768@100 | pass |
| visual | settings-gray-1366x768@100 | pass |
| a11y | axe settings-gray-1366x768@100 | pass |
| layout | fixed elements inside viewport settings-gray-1366x768@100 | pass |
| layout | no clipped toolbar items settings-gray-1366x768@100 | pass |
| keyboard | controls named + focus ring settings-gray-1366x768@100 | pass |
| visual | profile-gray-1366x768@100 | pass |
| a11y | axe profile-gray-1366x768@100 | pass |
| layout | fixed elements inside viewport profile-gray-1366x768@100 | pass |
| layout | no clipped toolbar items profile-gray-1366x768@100 | pass |
| keyboard | controls named + focus ring profile-gray-1366x768@100 | pass |
| visual | player-gray-1366x768@100 | pass |
| a11y | axe player-gray-1366x768@100 | pass |
| layout | fixed elements inside viewport player-gray-1366x768@100 | pass |
| layout | no clipped toolbar items player-gray-1366x768@100 | pass |
| keyboard | controls named + focus ring player-gray-1366x768@100 | pass |
| visual | video-pink-1366x768@100 | fail |
| a11y | axe video-pink-1366x768@100 | pass |
| layout | fixed elements inside viewport video-pink-1366x768@100 | pass |
| layout | no clipped toolbar items video-pink-1366x768@100 | pass |
| keyboard | controls named + focus ring video-pink-1366x768@100 | pass |
| visual | music-pink-1366x768@100 | pass |
| a11y | axe music-pink-1366x768@100 | pass |
| layout | fixed elements inside viewport music-pink-1366x768@100 | pass |
| layout | no clipped toolbar items music-pink-1366x768@100 | pass |
| keyboard | controls named + focus ring music-pink-1366x768@100 | pass |
| visual | combined-pink-1366x768@100 | pass |
| a11y | axe combined-pink-1366x768@100 | pass |
| layout | fixed elements inside viewport combined-pink-1366x768@100 | pass |
| layout | no clipped toolbar items combined-pink-1366x768@100 | pass |
| keyboard | controls named + focus ring combined-pink-1366x768@100 | pass |
| visual | library-pink-1366x768@100 | pass |
| a11y | axe library-pink-1366x768@100 | pass |
| layout | fixed elements inside viewport library-pink-1366x768@100 | pass |
| layout | no clipped toolbar items library-pink-1366x768@100 | pass |
| keyboard | controls named + focus ring library-pink-1366x768@100 | pass |
| visual | convert-pink-1366x768@100 | pass |
| a11y | axe convert-pink-1366x768@100 | pass |
| layout | fixed elements inside viewport convert-pink-1366x768@100 | pass |
| layout | no clipped toolbar items convert-pink-1366x768@100 | pass |
| keyboard | controls named + focus ring convert-pink-1366x768@100 | pass |
| visual | split-pink-1366x768@100 | pass |
| a11y | axe split-pink-1366x768@100 | pass |
| layout | fixed elements inside viewport split-pink-1366x768@100 | pass |
| layout | no clipped toolbar items split-pink-1366x768@100 | pass |
| keyboard | controls named + focus ring split-pink-1366x768@100 | pass |
| visual | jobs-pink-1366x768@100 | pass |
| a11y | axe jobs-pink-1366x768@100 | pass |
| layout | fixed elements inside viewport jobs-pink-1366x768@100 | pass |
| layout | no clipped toolbar items jobs-pink-1366x768@100 | pass |
| keyboard | controls named + focus ring jobs-pink-1366x768@100 | pass |
| visual | browser-pink-1366x768@100 | pass |
| a11y | axe browser-pink-1366x768@100 | pass |
| layout | fixed elements inside viewport browser-pink-1366x768@100 | pass |
| layout | no clipped toolbar items browser-pink-1366x768@100 | pass |
| keyboard | controls named + focus ring browser-pink-1366x768@100 | pass |
| visual | home-pink-1366x768@100 | pass |
| a11y | axe home-pink-1366x768@100 | pass |
| layout | fixed elements inside viewport home-pink-1366x768@100 | pass |
| layout | no clipped toolbar items home-pink-1366x768@100 | pass |
| keyboard | controls named + focus ring home-pink-1366x768@100 | pass |
| visual | dialog-command-search-pink-1366x768@100 | pass |
| a11y | axe dialog-command-search-pink-1366x768@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-pink-1366x768@100 | pass |
| layout | no clipped toolbar items dialog-command-search-pink-1366x768@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-pink-1366x768@100 | pass |
| visual | settings-pink-1366x768@100 | pass |
| a11y | axe settings-pink-1366x768@100 | pass |
| layout | fixed elements inside viewport settings-pink-1366x768@100 | pass |
| layout | no clipped toolbar items settings-pink-1366x768@100 | pass |
| keyboard | controls named + focus ring settings-pink-1366x768@100 | pass |
| visual | profile-pink-1366x768@100 | pass |
| a11y | axe profile-pink-1366x768@100 | pass |
| layout | fixed elements inside viewport profile-pink-1366x768@100 | pass |
| layout | no clipped toolbar items profile-pink-1366x768@100 | pass |
| keyboard | controls named + focus ring profile-pink-1366x768@100 | pass |
| visual | player-pink-1366x768@100 | pass |
| a11y | axe player-pink-1366x768@100 | pass |
| layout | fixed elements inside viewport player-pink-1366x768@100 | pass |
| layout | no clipped toolbar items player-pink-1366x768@100 | pass |
| keyboard | controls named + focus ring player-pink-1366x768@100 | pass |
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
| visual | home-hc-1366x768@100 | pass |
| a11y | axe home-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport home-hc-1366x768@100 | pass |
| layout | no clipped toolbar items home-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring home-hc-1366x768@100 | pass |
| visual | dialog-command-search-hc-1366x768@100 | pass |
| a11y | axe dialog-command-search-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-hc-1366x768@100 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-1366x768@100 | pass |
| visual | settings-hc-1366x768@100 | pass |
| a11y | axe settings-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport settings-hc-1366x768@100 | pass |
| layout | no clipped toolbar items settings-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring settings-hc-1366x768@100 | pass |
| visual | profile-hc-1366x768@100 | pass |
| a11y | axe profile-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport profile-hc-1366x768@100 | pass |
| layout | no clipped toolbar items profile-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring profile-hc-1366x768@100 | pass |
| visual | player-hc-1366x768@100 | pass |
| a11y | axe player-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport player-hc-1366x768@100 | pass |
| layout | no clipped toolbar items player-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring player-hc-1366x768@100 | pass |
| visual | video-hc-light-1366x768@100 | fail |
| a11y | axe video-hc-light-1366x768@100 | pass |
| layout | fixed elements inside viewport video-hc-light-1366x768@100 | pass |
| layout | no clipped toolbar items video-hc-light-1366x768@100 | pass |
| keyboard | controls named + focus ring video-hc-light-1366x768@100 | pass |
| visual | music-hc-light-1366x768@100 | pass |
| a11y | axe music-hc-light-1366x768@100 | pass |
| layout | fixed elements inside viewport music-hc-light-1366x768@100 | pass |
| layout | no clipped toolbar items music-hc-light-1366x768@100 | pass |
| keyboard | controls named + focus ring music-hc-light-1366x768@100 | pass |
| visual | combined-hc-light-1366x768@100 | pass |
| a11y | axe combined-hc-light-1366x768@100 | pass |
| layout | fixed elements inside viewport combined-hc-light-1366x768@100 | pass |
| layout | no clipped toolbar items combined-hc-light-1366x768@100 | pass |
| keyboard | controls named + focus ring combined-hc-light-1366x768@100 | pass |
| visual | library-hc-light-1366x768@100 | pass |
| a11y | axe library-hc-light-1366x768@100 | pass |
| layout | fixed elements inside viewport library-hc-light-1366x768@100 | pass |
| layout | no clipped toolbar items library-hc-light-1366x768@100 | pass |
| keyboard | controls named + focus ring library-hc-light-1366x768@100 | pass |
| visual | convert-hc-light-1366x768@100 | pass |
| a11y | axe convert-hc-light-1366x768@100 | pass |
| layout | fixed elements inside viewport convert-hc-light-1366x768@100 | pass |
| layout | no clipped toolbar items convert-hc-light-1366x768@100 | pass |
| keyboard | controls named + focus ring convert-hc-light-1366x768@100 | pass |
| visual | split-hc-light-1366x768@100 | pass |
| a11y | axe split-hc-light-1366x768@100 | pass |
| layout | fixed elements inside viewport split-hc-light-1366x768@100 | pass |
| layout | no clipped toolbar items split-hc-light-1366x768@100 | pass |
| keyboard | controls named + focus ring split-hc-light-1366x768@100 | pass |
| visual | jobs-hc-light-1366x768@100 | pass |
| a11y | axe jobs-hc-light-1366x768@100 | pass |
| layout | fixed elements inside viewport jobs-hc-light-1366x768@100 | pass |
| layout | no clipped toolbar items jobs-hc-light-1366x768@100 | pass |
| keyboard | controls named + focus ring jobs-hc-light-1366x768@100 | pass |
| visual | browser-hc-light-1366x768@100 | pass |
| a11y | axe browser-hc-light-1366x768@100 | pass |
| layout | fixed elements inside viewport browser-hc-light-1366x768@100 | pass |
| layout | no clipped toolbar items browser-hc-light-1366x768@100 | pass |
| keyboard | controls named + focus ring browser-hc-light-1366x768@100 | pass |
| visual | home-hc-light-1366x768@100 | pass |
| a11y | axe home-hc-light-1366x768@100 | pass |
| layout | fixed elements inside viewport home-hc-light-1366x768@100 | pass |
| layout | no clipped toolbar items home-hc-light-1366x768@100 | pass |
| keyboard | controls named + focus ring home-hc-light-1366x768@100 | pass |
| visual | dialog-command-search-hc-light-1366x768@100 | pass |
| a11y | axe dialog-command-search-hc-light-1366x768@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-hc-light-1366x768@100 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-light-1366x768@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-light-1366x768@100 | pass |
| visual | settings-hc-light-1366x768@100 | pass |
| a11y | axe settings-hc-light-1366x768@100 | pass |
| layout | fixed elements inside viewport settings-hc-light-1366x768@100 | pass |
| layout | no clipped toolbar items settings-hc-light-1366x768@100 | pass |
| keyboard | controls named + focus ring settings-hc-light-1366x768@100 | pass |
| visual | profile-hc-light-1366x768@100 | pass |
| a11y | axe profile-hc-light-1366x768@100 | pass |
| layout | fixed elements inside viewport profile-hc-light-1366x768@100 | pass |
| layout | no clipped toolbar items profile-hc-light-1366x768@100 | pass |
| keyboard | controls named + focus ring profile-hc-light-1366x768@100 | pass |
| visual | player-hc-light-1366x768@100 | pass |
| a11y | axe player-hc-light-1366x768@100 | pass |
| layout | fixed elements inside viewport player-hc-light-1366x768@100 | pass |
| layout | no clipped toolbar items player-hc-light-1366x768@100 | pass |
| keyboard | controls named + focus ring player-hc-light-1366x768@100 | pass |
| visual | gallery-mirage-1366x768@100 | fail |
| visual | gallery-studio-1366x768@100 | fail |
| visual | gallery-hardware-1366x768@100 | fail |
| visual | gallery-light-1366x768@100 | pass |
| visual | gallery-gray-1366x768@100 | fail |
| visual | gallery-pink-1366x768@100 | fail |
| visual | gallery-hc-1366x768@100 | fail |
| visual | gallery-hc-light-1366x768@100 | fail |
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
| visual | home-mirage-1366x768@150 | pass |
| layout | fixed elements inside viewport home-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items home-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring home-mirage-1366x768@150 | pass |
| visual | dialog-command-search-mirage-1366x768@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items dialog-command-search-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-mirage-1366x768@150 | pass |
| visual | settings-mirage-1366x768@150 | pass |
| layout | fixed elements inside viewport settings-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items settings-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring settings-mirage-1366x768@150 | pass |
| visual | profile-mirage-1366x768@150 | pass |
| layout | fixed elements inside viewport profile-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items profile-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring profile-mirage-1366x768@150 | pass |
| visual | player-mirage-1366x768@150 | pass |
| layout | fixed elements inside viewport player-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items player-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring player-mirage-1366x768@150 | pass |
| visual | video-studio-1366x768@150 | fail |
| layout | fixed elements inside viewport video-studio-1366x768@150 | pass |
| layout | no clipped toolbar items video-studio-1366x768@150 | pass |
| keyboard | controls named + focus ring video-studio-1366x768@150 | pass |
| visual | music-studio-1366x768@150 | pass |
| layout | fixed elements inside viewport music-studio-1366x768@150 | pass |
| layout | no clipped toolbar items music-studio-1366x768@150 | pass |
| keyboard | controls named + focus ring music-studio-1366x768@150 | pass |
| visual | combined-studio-1366x768@150 | pass |
| layout | fixed elements inside viewport combined-studio-1366x768@150 | pass |
| layout | no clipped toolbar items combined-studio-1366x768@150 | pass |
| keyboard | controls named + focus ring combined-studio-1366x768@150 | pass |
| visual | library-studio-1366x768@150 | pass |
| layout | fixed elements inside viewport library-studio-1366x768@150 | pass |
| layout | no clipped toolbar items library-studio-1366x768@150 | pass |
| keyboard | controls named + focus ring library-studio-1366x768@150 | pass |
| visual | convert-studio-1366x768@150 | pass |
| layout | fixed elements inside viewport convert-studio-1366x768@150 | pass |
| layout | no clipped toolbar items convert-studio-1366x768@150 | pass |
| keyboard | controls named + focus ring convert-studio-1366x768@150 | pass |
| visual | split-studio-1366x768@150 | pass |
| layout | fixed elements inside viewport split-studio-1366x768@150 | pass |
| layout | no clipped toolbar items split-studio-1366x768@150 | pass |
| keyboard | controls named + focus ring split-studio-1366x768@150 | pass |
| visual | jobs-studio-1366x768@150 | pass |
| layout | fixed elements inside viewport jobs-studio-1366x768@150 | pass |
| layout | no clipped toolbar items jobs-studio-1366x768@150 | pass |
| keyboard | controls named + focus ring jobs-studio-1366x768@150 | pass |
| visual | browser-studio-1366x768@150 | pass |
| layout | fixed elements inside viewport browser-studio-1366x768@150 | pass |
| layout | no clipped toolbar items browser-studio-1366x768@150 | pass |
| keyboard | controls named + focus ring browser-studio-1366x768@150 | pass |
| visual | home-studio-1366x768@150 | pass |
| layout | fixed elements inside viewport home-studio-1366x768@150 | pass |
| layout | no clipped toolbar items home-studio-1366x768@150 | pass |
| keyboard | controls named + focus ring home-studio-1366x768@150 | pass |
| visual | dialog-command-search-studio-1366x768@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-studio-1366x768@150 | pass |
| layout | no clipped toolbar items dialog-command-search-studio-1366x768@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-studio-1366x768@150 | pass |
| visual | settings-studio-1366x768@150 | pass |
| layout | fixed elements inside viewport settings-studio-1366x768@150 | pass |
| layout | no clipped toolbar items settings-studio-1366x768@150 | pass |
| keyboard | controls named + focus ring settings-studio-1366x768@150 | pass |
| visual | profile-studio-1366x768@150 | pass |
| layout | fixed elements inside viewport profile-studio-1366x768@150 | pass |
| layout | no clipped toolbar items profile-studio-1366x768@150 | pass |
| keyboard | controls named + focus ring profile-studio-1366x768@150 | pass |
| visual | player-studio-1366x768@150 | pass |
| layout | fixed elements inside viewport player-studio-1366x768@150 | pass |
| layout | no clipped toolbar items player-studio-1366x768@150 | pass |
| keyboard | controls named + focus ring player-studio-1366x768@150 | pass |
| visual | video-hardware-1366x768@150 | fail |
| layout | fixed elements inside viewport video-hardware-1366x768@150 | pass |
| layout | no clipped toolbar items video-hardware-1366x768@150 | pass |
| keyboard | controls named + focus ring video-hardware-1366x768@150 | pass |
| visual | music-hardware-1366x768@150 | pass |
| layout | fixed elements inside viewport music-hardware-1366x768@150 | pass |
| layout | no clipped toolbar items music-hardware-1366x768@150 | pass |
| keyboard | controls named + focus ring music-hardware-1366x768@150 | pass |
| visual | combined-hardware-1366x768@150 | pass |
| layout | fixed elements inside viewport combined-hardware-1366x768@150 | pass |
| layout | no clipped toolbar items combined-hardware-1366x768@150 | pass |
| keyboard | controls named + focus ring combined-hardware-1366x768@150 | pass |
| visual | library-hardware-1366x768@150 | pass |
| layout | fixed elements inside viewport library-hardware-1366x768@150 | pass |
| layout | no clipped toolbar items library-hardware-1366x768@150 | pass |
| keyboard | controls named + focus ring library-hardware-1366x768@150 | pass |
| visual | convert-hardware-1366x768@150 | pass |
| layout | fixed elements inside viewport convert-hardware-1366x768@150 | pass |
| layout | no clipped toolbar items convert-hardware-1366x768@150 | pass |
| keyboard | controls named + focus ring convert-hardware-1366x768@150 | pass |
| visual | split-hardware-1366x768@150 | pass |
| layout | fixed elements inside viewport split-hardware-1366x768@150 | pass |
| layout | no clipped toolbar items split-hardware-1366x768@150 | pass |
| keyboard | controls named + focus ring split-hardware-1366x768@150 | pass |
| visual | jobs-hardware-1366x768@150 | pass |
| layout | fixed elements inside viewport jobs-hardware-1366x768@150 | pass |
| layout | no clipped toolbar items jobs-hardware-1366x768@150 | pass |
| keyboard | controls named + focus ring jobs-hardware-1366x768@150 | pass |
| visual | browser-hardware-1366x768@150 | pass |
| layout | fixed elements inside viewport browser-hardware-1366x768@150 | pass |
| layout | no clipped toolbar items browser-hardware-1366x768@150 | pass |
| keyboard | controls named + focus ring browser-hardware-1366x768@150 | pass |
| visual | home-hardware-1366x768@150 | pass |
| layout | fixed elements inside viewport home-hardware-1366x768@150 | pass |
| layout | no clipped toolbar items home-hardware-1366x768@150 | pass |
| keyboard | controls named + focus ring home-hardware-1366x768@150 | pass |
| visual | dialog-command-search-hardware-1366x768@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-hardware-1366x768@150 | pass |
| layout | no clipped toolbar items dialog-command-search-hardware-1366x768@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-hardware-1366x768@150 | pass |
| visual | settings-hardware-1366x768@150 | pass |
| layout | fixed elements inside viewport settings-hardware-1366x768@150 | pass |
| layout | no clipped toolbar items settings-hardware-1366x768@150 | pass |
| keyboard | controls named + focus ring settings-hardware-1366x768@150 | pass |
| visual | profile-hardware-1366x768@150 | pass |
| layout | fixed elements inside viewport profile-hardware-1366x768@150 | pass |
| layout | no clipped toolbar items profile-hardware-1366x768@150 | pass |
| keyboard | controls named + focus ring profile-hardware-1366x768@150 | pass |
| visual | player-hardware-1366x768@150 | pass |
| layout | fixed elements inside viewport player-hardware-1366x768@150 | pass |
| layout | no clipped toolbar items player-hardware-1366x768@150 | pass |
| keyboard | controls named + focus ring player-hardware-1366x768@150 | pass |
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
| visual | home-light-1366x768@150 | pass |
| layout | fixed elements inside viewport home-light-1366x768@150 | pass |
| layout | no clipped toolbar items home-light-1366x768@150 | pass |
| keyboard | controls named + focus ring home-light-1366x768@150 | pass |
| visual | dialog-command-search-light-1366x768@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-light-1366x768@150 | pass |
| layout | no clipped toolbar items dialog-command-search-light-1366x768@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-light-1366x768@150 | pass |
| visual | settings-light-1366x768@150 | pass |
| layout | fixed elements inside viewport settings-light-1366x768@150 | pass |
| layout | no clipped toolbar items settings-light-1366x768@150 | pass |
| keyboard | controls named + focus ring settings-light-1366x768@150 | pass |
| visual | profile-light-1366x768@150 | pass |
| layout | fixed elements inside viewport profile-light-1366x768@150 | pass |
| layout | no clipped toolbar items profile-light-1366x768@150 | pass |
| keyboard | controls named + focus ring profile-light-1366x768@150 | pass |
| visual | player-light-1366x768@150 | pass |
| layout | fixed elements inside viewport player-light-1366x768@150 | pass |
| layout | no clipped toolbar items player-light-1366x768@150 | pass |
| keyboard | controls named + focus ring player-light-1366x768@150 | pass |
| visual | video-gray-1366x768@150 | fail |
| layout | fixed elements inside viewport video-gray-1366x768@150 | pass |
| layout | no clipped toolbar items video-gray-1366x768@150 | pass |
| keyboard | controls named + focus ring video-gray-1366x768@150 | pass |
| visual | music-gray-1366x768@150 | pass |
| layout | fixed elements inside viewport music-gray-1366x768@150 | pass |
| layout | no clipped toolbar items music-gray-1366x768@150 | pass |
| keyboard | controls named + focus ring music-gray-1366x768@150 | pass |
| visual | combined-gray-1366x768@150 | pass |
| layout | fixed elements inside viewport combined-gray-1366x768@150 | pass |
| layout | no clipped toolbar items combined-gray-1366x768@150 | pass |
| keyboard | controls named + focus ring combined-gray-1366x768@150 | pass |
| visual | library-gray-1366x768@150 | pass |
| layout | fixed elements inside viewport library-gray-1366x768@150 | pass |
| layout | no clipped toolbar items library-gray-1366x768@150 | pass |
| keyboard | controls named + focus ring library-gray-1366x768@150 | pass |
| visual | convert-gray-1366x768@150 | pass |
| layout | fixed elements inside viewport convert-gray-1366x768@150 | pass |
| layout | no clipped toolbar items convert-gray-1366x768@150 | pass |
| keyboard | controls named + focus ring convert-gray-1366x768@150 | pass |
| visual | split-gray-1366x768@150 | pass |
| layout | fixed elements inside viewport split-gray-1366x768@150 | pass |
| layout | no clipped toolbar items split-gray-1366x768@150 | pass |
| keyboard | controls named + focus ring split-gray-1366x768@150 | pass |
| visual | jobs-gray-1366x768@150 | pass |
| layout | fixed elements inside viewport jobs-gray-1366x768@150 | pass |
| layout | no clipped toolbar items jobs-gray-1366x768@150 | pass |
| keyboard | controls named + focus ring jobs-gray-1366x768@150 | pass |
| visual | browser-gray-1366x768@150 | pass |
| layout | fixed elements inside viewport browser-gray-1366x768@150 | pass |
| layout | no clipped toolbar items browser-gray-1366x768@150 | pass |
| keyboard | controls named + focus ring browser-gray-1366x768@150 | pass |
| visual | home-gray-1366x768@150 | pass |
| layout | fixed elements inside viewport home-gray-1366x768@150 | pass |
| layout | no clipped toolbar items home-gray-1366x768@150 | pass |
| keyboard | controls named + focus ring home-gray-1366x768@150 | pass |
| visual | dialog-command-search-gray-1366x768@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-gray-1366x768@150 | pass |
| layout | no clipped toolbar items dialog-command-search-gray-1366x768@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-gray-1366x768@150 | pass |
| visual | settings-gray-1366x768@150 | pass |
| layout | fixed elements inside viewport settings-gray-1366x768@150 | pass |
| layout | no clipped toolbar items settings-gray-1366x768@150 | pass |
| keyboard | controls named + focus ring settings-gray-1366x768@150 | pass |
| visual | profile-gray-1366x768@150 | pass |
| layout | fixed elements inside viewport profile-gray-1366x768@150 | pass |
| layout | no clipped toolbar items profile-gray-1366x768@150 | pass |
| keyboard | controls named + focus ring profile-gray-1366x768@150 | pass |
| visual | player-gray-1366x768@150 | pass |
| layout | fixed elements inside viewport player-gray-1366x768@150 | pass |
| layout | no clipped toolbar items player-gray-1366x768@150 | pass |
| keyboard | controls named + focus ring player-gray-1366x768@150 | pass |
| visual | video-pink-1366x768@150 | fail |
| layout | fixed elements inside viewport video-pink-1366x768@150 | pass |
| layout | no clipped toolbar items video-pink-1366x768@150 | pass |
| keyboard | controls named + focus ring video-pink-1366x768@150 | pass |
| visual | music-pink-1366x768@150 | pass |
| layout | fixed elements inside viewport music-pink-1366x768@150 | pass |
| layout | no clipped toolbar items music-pink-1366x768@150 | pass |
| keyboard | controls named + focus ring music-pink-1366x768@150 | pass |
| visual | combined-pink-1366x768@150 | pass |
| layout | fixed elements inside viewport combined-pink-1366x768@150 | pass |
| layout | no clipped toolbar items combined-pink-1366x768@150 | pass |
| keyboard | controls named + focus ring combined-pink-1366x768@150 | pass |
| visual | library-pink-1366x768@150 | pass |
| layout | fixed elements inside viewport library-pink-1366x768@150 | pass |
| layout | no clipped toolbar items library-pink-1366x768@150 | pass |
| keyboard | controls named + focus ring library-pink-1366x768@150 | pass |
| visual | convert-pink-1366x768@150 | pass |
| layout | fixed elements inside viewport convert-pink-1366x768@150 | pass |
| layout | no clipped toolbar items convert-pink-1366x768@150 | pass |
| keyboard | controls named + focus ring convert-pink-1366x768@150 | pass |
| visual | split-pink-1366x768@150 | pass |
| layout | fixed elements inside viewport split-pink-1366x768@150 | pass |
| layout | no clipped toolbar items split-pink-1366x768@150 | pass |
| keyboard | controls named + focus ring split-pink-1366x768@150 | pass |
| visual | jobs-pink-1366x768@150 | pass |
| layout | fixed elements inside viewport jobs-pink-1366x768@150 | pass |
| layout | no clipped toolbar items jobs-pink-1366x768@150 | pass |
| keyboard | controls named + focus ring jobs-pink-1366x768@150 | pass |
| visual | browser-pink-1366x768@150 | pass |
| layout | fixed elements inside viewport browser-pink-1366x768@150 | pass |
| layout | no clipped toolbar items browser-pink-1366x768@150 | pass |
| keyboard | controls named + focus ring browser-pink-1366x768@150 | pass |
| visual | home-pink-1366x768@150 | pass |
| layout | fixed elements inside viewport home-pink-1366x768@150 | pass |
| layout | no clipped toolbar items home-pink-1366x768@150 | pass |
| keyboard | controls named + focus ring home-pink-1366x768@150 | pass |
| visual | dialog-command-search-pink-1366x768@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-pink-1366x768@150 | pass |
| layout | no clipped toolbar items dialog-command-search-pink-1366x768@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-pink-1366x768@150 | pass |
| visual | settings-pink-1366x768@150 | pass |
| layout | fixed elements inside viewport settings-pink-1366x768@150 | pass |
| layout | no clipped toolbar items settings-pink-1366x768@150 | pass |
| keyboard | controls named + focus ring settings-pink-1366x768@150 | pass |
| visual | profile-pink-1366x768@150 | pass |
| layout | fixed elements inside viewport profile-pink-1366x768@150 | pass |
| layout | no clipped toolbar items profile-pink-1366x768@150 | pass |
| keyboard | controls named + focus ring profile-pink-1366x768@150 | pass |
| visual | player-pink-1366x768@150 | pass |
| layout | fixed elements inside viewport player-pink-1366x768@150 | pass |
| layout | no clipped toolbar items player-pink-1366x768@150 | pass |
| keyboard | controls named + focus ring player-pink-1366x768@150 | pass |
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
| visual | home-hc-1366x768@150 | pass |
| layout | fixed elements inside viewport home-hc-1366x768@150 | pass |
| layout | no clipped toolbar items home-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring home-hc-1366x768@150 | pass |
| visual | dialog-command-search-hc-1366x768@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-hc-1366x768@150 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-1366x768@150 | pass |
| visual | settings-hc-1366x768@150 | pass |
| layout | fixed elements inside viewport settings-hc-1366x768@150 | pass |
| layout | no clipped toolbar items settings-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring settings-hc-1366x768@150 | pass |
| visual | profile-hc-1366x768@150 | pass |
| layout | fixed elements inside viewport profile-hc-1366x768@150 | pass |
| layout | no clipped toolbar items profile-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring profile-hc-1366x768@150 | pass |
| visual | player-hc-1366x768@150 | pass |
| layout | fixed elements inside viewport player-hc-1366x768@150 | pass |
| layout | no clipped toolbar items player-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring player-hc-1366x768@150 | pass |
| visual | video-hc-light-1366x768@150 | fail |
| layout | fixed elements inside viewport video-hc-light-1366x768@150 | pass |
| layout | no clipped toolbar items video-hc-light-1366x768@150 | pass |
| keyboard | controls named + focus ring video-hc-light-1366x768@150 | pass |
| visual | music-hc-light-1366x768@150 | pass |
| layout | fixed elements inside viewport music-hc-light-1366x768@150 | pass |
| layout | no clipped toolbar items music-hc-light-1366x768@150 | pass |
| keyboard | controls named + focus ring music-hc-light-1366x768@150 | pass |
| visual | combined-hc-light-1366x768@150 | pass |
| layout | fixed elements inside viewport combined-hc-light-1366x768@150 | pass |
| layout | no clipped toolbar items combined-hc-light-1366x768@150 | pass |
| keyboard | controls named + focus ring combined-hc-light-1366x768@150 | pass |
| visual | library-hc-light-1366x768@150 | pass |
| layout | fixed elements inside viewport library-hc-light-1366x768@150 | pass |
| layout | no clipped toolbar items library-hc-light-1366x768@150 | pass |
| keyboard | controls named + focus ring library-hc-light-1366x768@150 | pass |
| visual | convert-hc-light-1366x768@150 | pass |
| layout | fixed elements inside viewport convert-hc-light-1366x768@150 | pass |
| layout | no clipped toolbar items convert-hc-light-1366x768@150 | pass |
| keyboard | controls named + focus ring convert-hc-light-1366x768@150 | pass |
| visual | split-hc-light-1366x768@150 | pass |
| layout | fixed elements inside viewport split-hc-light-1366x768@150 | pass |
| layout | no clipped toolbar items split-hc-light-1366x768@150 | pass |
| keyboard | controls named + focus ring split-hc-light-1366x768@150 | pass |
| visual | jobs-hc-light-1366x768@150 | pass |
| layout | fixed elements inside viewport jobs-hc-light-1366x768@150 | pass |
| layout | no clipped toolbar items jobs-hc-light-1366x768@150 | pass |
| keyboard | controls named + focus ring jobs-hc-light-1366x768@150 | pass |
| visual | browser-hc-light-1366x768@150 | pass |
| layout | fixed elements inside viewport browser-hc-light-1366x768@150 | pass |
| layout | no clipped toolbar items browser-hc-light-1366x768@150 | pass |
| keyboard | controls named + focus ring browser-hc-light-1366x768@150 | pass |
| visual | home-hc-light-1366x768@150 | pass |
| layout | fixed elements inside viewport home-hc-light-1366x768@150 | pass |
| layout | no clipped toolbar items home-hc-light-1366x768@150 | pass |
| keyboard | controls named + focus ring home-hc-light-1366x768@150 | pass |
| visual | dialog-command-search-hc-light-1366x768@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-hc-light-1366x768@150 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-light-1366x768@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-light-1366x768@150 | pass |
| visual | settings-hc-light-1366x768@150 | pass |
| layout | fixed elements inside viewport settings-hc-light-1366x768@150 | pass |
| layout | no clipped toolbar items settings-hc-light-1366x768@150 | pass |
| keyboard | controls named + focus ring settings-hc-light-1366x768@150 | pass |
| visual | profile-hc-light-1366x768@150 | pass |
| layout | fixed elements inside viewport profile-hc-light-1366x768@150 | pass |
| layout | no clipped toolbar items profile-hc-light-1366x768@150 | pass |
| keyboard | controls named + focus ring profile-hc-light-1366x768@150 | pass |
| visual | player-hc-light-1366x768@150 | pass |
| layout | fixed elements inside viewport player-hc-light-1366x768@150 | pass |
| layout | no clipped toolbar items player-hc-light-1366x768@150 | pass |
| keyboard | controls named + focus ring player-hc-light-1366x768@150 | pass |
| visual | gallery-mirage-1366x768@150 | pass |
| visual | gallery-studio-1366x768@150 | pass |
| visual | gallery-hardware-1366x768@150 | pass |
| visual | gallery-light-1366x768@150 | pass |
| visual | gallery-gray-1366x768@150 | pass |
| visual | gallery-pink-1366x768@150 | pass |
| visual | gallery-hc-1366x768@150 | pass |
| visual | gallery-hc-light-1366x768@150 | pass |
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
| visual | home-mirage-1920x1080@100 | pass |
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
| visual | video-studio-1920x1080@100 | fail |
| a11y | axe video-studio-1920x1080@100 | pass |
| layout | fixed elements inside viewport video-studio-1920x1080@100 | pass |
| layout | no clipped toolbar items video-studio-1920x1080@100 | pass |
| keyboard | controls named + focus ring video-studio-1920x1080@100 | pass |
| visual | music-studio-1920x1080@100 | pass |
| a11y | axe music-studio-1920x1080@100 | pass |
| layout | fixed elements inside viewport music-studio-1920x1080@100 | pass |
| layout | no clipped toolbar items music-studio-1920x1080@100 | pass |
| keyboard | controls named + focus ring music-studio-1920x1080@100 | pass |
| visual | combined-studio-1920x1080@100 | pass |
| a11y | axe combined-studio-1920x1080@100 | pass |
| layout | fixed elements inside viewport combined-studio-1920x1080@100 | pass |
| layout | no clipped toolbar items combined-studio-1920x1080@100 | pass |
| keyboard | controls named + focus ring combined-studio-1920x1080@100 | pass |
| visual | library-studio-1920x1080@100 | pass |
| a11y | axe library-studio-1920x1080@100 | pass |
| layout | fixed elements inside viewport library-studio-1920x1080@100 | pass |
| layout | no clipped toolbar items library-studio-1920x1080@100 | pass |
| keyboard | controls named + focus ring library-studio-1920x1080@100 | pass |
| visual | convert-studio-1920x1080@100 | pass |
| a11y | axe convert-studio-1920x1080@100 | pass |
| layout | fixed elements inside viewport convert-studio-1920x1080@100 | pass |
| layout | no clipped toolbar items convert-studio-1920x1080@100 | pass |
| keyboard | controls named + focus ring convert-studio-1920x1080@100 | pass |
| visual | split-studio-1920x1080@100 | pass |
| a11y | axe split-studio-1920x1080@100 | pass |
| layout | fixed elements inside viewport split-studio-1920x1080@100 | pass |
| layout | no clipped toolbar items split-studio-1920x1080@100 | pass |
| keyboard | controls named + focus ring split-studio-1920x1080@100 | pass |
| visual | jobs-studio-1920x1080@100 | pass |
| a11y | axe jobs-studio-1920x1080@100 | pass |
| layout | fixed elements inside viewport jobs-studio-1920x1080@100 | pass |
| layout | no clipped toolbar items jobs-studio-1920x1080@100 | pass |
| keyboard | controls named + focus ring jobs-studio-1920x1080@100 | pass |
| visual | browser-studio-1920x1080@100 | pass |
| a11y | axe browser-studio-1920x1080@100 | pass |
| layout | fixed elements inside viewport browser-studio-1920x1080@100 | pass |
| layout | no clipped toolbar items browser-studio-1920x1080@100 | pass |
| keyboard | controls named + focus ring browser-studio-1920x1080@100 | pass |
| visual | home-studio-1920x1080@100 | pass |
| a11y | axe home-studio-1920x1080@100 | pass |
| layout | fixed elements inside viewport home-studio-1920x1080@100 | pass |
| layout | no clipped toolbar items home-studio-1920x1080@100 | pass |
| keyboard | controls named + focus ring home-studio-1920x1080@100 | pass |
| visual | dialog-command-search-studio-1920x1080@100 | pass |
| a11y | axe dialog-command-search-studio-1920x1080@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-studio-1920x1080@100 | pass |
| layout | no clipped toolbar items dialog-command-search-studio-1920x1080@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-studio-1920x1080@100 | pass |
| visual | settings-studio-1920x1080@100 | pass |
| a11y | axe settings-studio-1920x1080@100 | pass |
| layout | fixed elements inside viewport settings-studio-1920x1080@100 | pass |
| layout | no clipped toolbar items settings-studio-1920x1080@100 | pass |
| keyboard | controls named + focus ring settings-studio-1920x1080@100 | pass |
| visual | profile-studio-1920x1080@100 | pass |
| a11y | axe profile-studio-1920x1080@100 | pass |
| layout | fixed elements inside viewport profile-studio-1920x1080@100 | pass |
| layout | no clipped toolbar items profile-studio-1920x1080@100 | pass |
| keyboard | controls named + focus ring profile-studio-1920x1080@100 | pass |
| visual | player-studio-1920x1080@100 | pass |
| a11y | axe player-studio-1920x1080@100 | pass |
| layout | fixed elements inside viewport player-studio-1920x1080@100 | pass |
| layout | no clipped toolbar items player-studio-1920x1080@100 | pass |
| keyboard | controls named + focus ring player-studio-1920x1080@100 | pass |
| visual | video-hardware-1920x1080@100 | fail |
| a11y | axe video-hardware-1920x1080@100 | pass |
| layout | fixed elements inside viewport video-hardware-1920x1080@100 | pass |
| layout | no clipped toolbar items video-hardware-1920x1080@100 | pass |
| keyboard | controls named + focus ring video-hardware-1920x1080@100 | pass |
| visual | music-hardware-1920x1080@100 | pass |
| a11y | axe music-hardware-1920x1080@100 | pass |
| layout | fixed elements inside viewport music-hardware-1920x1080@100 | pass |
| layout | no clipped toolbar items music-hardware-1920x1080@100 | pass |
| keyboard | controls named + focus ring music-hardware-1920x1080@100 | pass |
| visual | combined-hardware-1920x1080@100 | pass |
| a11y | axe combined-hardware-1920x1080@100 | pass |
| layout | fixed elements inside viewport combined-hardware-1920x1080@100 | pass |
| layout | no clipped toolbar items combined-hardware-1920x1080@100 | pass |
| keyboard | controls named + focus ring combined-hardware-1920x1080@100 | pass |
| visual | library-hardware-1920x1080@100 | pass |
| a11y | axe library-hardware-1920x1080@100 | pass |
| layout | fixed elements inside viewport library-hardware-1920x1080@100 | pass |
| layout | no clipped toolbar items library-hardware-1920x1080@100 | pass |
| keyboard | controls named + focus ring library-hardware-1920x1080@100 | pass |
| visual | convert-hardware-1920x1080@100 | pass |
| a11y | axe convert-hardware-1920x1080@100 | pass |
| layout | fixed elements inside viewport convert-hardware-1920x1080@100 | pass |
| layout | no clipped toolbar items convert-hardware-1920x1080@100 | pass |
| keyboard | controls named + focus ring convert-hardware-1920x1080@100 | pass |
| visual | split-hardware-1920x1080@100 | pass |
| a11y | axe split-hardware-1920x1080@100 | pass |
| layout | fixed elements inside viewport split-hardware-1920x1080@100 | pass |
| layout | no clipped toolbar items split-hardware-1920x1080@100 | pass |
| keyboard | controls named + focus ring split-hardware-1920x1080@100 | pass |
| visual | jobs-hardware-1920x1080@100 | pass |
| a11y | axe jobs-hardware-1920x1080@100 | pass |
| layout | fixed elements inside viewport jobs-hardware-1920x1080@100 | pass |
| layout | no clipped toolbar items jobs-hardware-1920x1080@100 | pass |
| keyboard | controls named + focus ring jobs-hardware-1920x1080@100 | pass |
| visual | browser-hardware-1920x1080@100 | pass |
| a11y | axe browser-hardware-1920x1080@100 | pass |
| layout | fixed elements inside viewport browser-hardware-1920x1080@100 | pass |
| layout | no clipped toolbar items browser-hardware-1920x1080@100 | pass |
| keyboard | controls named + focus ring browser-hardware-1920x1080@100 | pass |
| visual | home-hardware-1920x1080@100 | pass |
| a11y | axe home-hardware-1920x1080@100 | pass |
| layout | fixed elements inside viewport home-hardware-1920x1080@100 | pass |
| layout | no clipped toolbar items home-hardware-1920x1080@100 | pass |
| keyboard | controls named + focus ring home-hardware-1920x1080@100 | pass |
| visual | dialog-command-search-hardware-1920x1080@100 | pass |
| a11y | axe dialog-command-search-hardware-1920x1080@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-hardware-1920x1080@100 | pass |
| layout | no clipped toolbar items dialog-command-search-hardware-1920x1080@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-hardware-1920x1080@100 | pass |
| visual | settings-hardware-1920x1080@100 | pass |
| a11y | axe settings-hardware-1920x1080@100 | pass |
| layout | fixed elements inside viewport settings-hardware-1920x1080@100 | pass |
| layout | no clipped toolbar items settings-hardware-1920x1080@100 | pass |
| keyboard | controls named + focus ring settings-hardware-1920x1080@100 | pass |
| visual | profile-hardware-1920x1080@100 | pass |
| a11y | axe profile-hardware-1920x1080@100 | pass |
| layout | fixed elements inside viewport profile-hardware-1920x1080@100 | pass |
| layout | no clipped toolbar items profile-hardware-1920x1080@100 | pass |
| keyboard | controls named + focus ring profile-hardware-1920x1080@100 | pass |
| visual | player-hardware-1920x1080@100 | pass |
| a11y | axe player-hardware-1920x1080@100 | pass |
| layout | fixed elements inside viewport player-hardware-1920x1080@100 | pass |
| layout | no clipped toolbar items player-hardware-1920x1080@100 | pass |
| keyboard | controls named + focus ring player-hardware-1920x1080@100 | pass |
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
| visual | home-light-1920x1080@100 | pass |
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
| visual | video-gray-1920x1080@100 | fail |
| a11y | axe video-gray-1920x1080@100 | pass |
| layout | fixed elements inside viewport video-gray-1920x1080@100 | pass |
| layout | no clipped toolbar items video-gray-1920x1080@100 | pass |
| keyboard | controls named + focus ring video-gray-1920x1080@100 | pass |
| visual | music-gray-1920x1080@100 | pass |
| a11y | axe music-gray-1920x1080@100 | pass |
| layout | fixed elements inside viewport music-gray-1920x1080@100 | pass |
| layout | no clipped toolbar items music-gray-1920x1080@100 | pass |
| keyboard | controls named + focus ring music-gray-1920x1080@100 | pass |
| visual | combined-gray-1920x1080@100 | pass |
| a11y | axe combined-gray-1920x1080@100 | pass |
| layout | fixed elements inside viewport combined-gray-1920x1080@100 | pass |
| layout | no clipped toolbar items combined-gray-1920x1080@100 | pass |
| keyboard | controls named + focus ring combined-gray-1920x1080@100 | pass |
| visual | library-gray-1920x1080@100 | pass |
| a11y | axe library-gray-1920x1080@100 | pass |
| layout | fixed elements inside viewport library-gray-1920x1080@100 | pass |
| layout | no clipped toolbar items library-gray-1920x1080@100 | pass |
| keyboard | controls named + focus ring library-gray-1920x1080@100 | pass |
| visual | convert-gray-1920x1080@100 | pass |
| a11y | axe convert-gray-1920x1080@100 | pass |
| layout | fixed elements inside viewport convert-gray-1920x1080@100 | pass |
| layout | no clipped toolbar items convert-gray-1920x1080@100 | pass |
| keyboard | controls named + focus ring convert-gray-1920x1080@100 | pass |
| visual | split-gray-1920x1080@100 | pass |
| a11y | axe split-gray-1920x1080@100 | pass |
| layout | fixed elements inside viewport split-gray-1920x1080@100 | pass |
| layout | no clipped toolbar items split-gray-1920x1080@100 | pass |
| keyboard | controls named + focus ring split-gray-1920x1080@100 | pass |
| visual | jobs-gray-1920x1080@100 | pass |
| a11y | axe jobs-gray-1920x1080@100 | pass |
| layout | fixed elements inside viewport jobs-gray-1920x1080@100 | pass |
| layout | no clipped toolbar items jobs-gray-1920x1080@100 | pass |
| keyboard | controls named + focus ring jobs-gray-1920x1080@100 | pass |
| visual | browser-gray-1920x1080@100 | pass |
| a11y | axe browser-gray-1920x1080@100 | pass |
| layout | fixed elements inside viewport browser-gray-1920x1080@100 | pass |
| layout | no clipped toolbar items browser-gray-1920x1080@100 | pass |
| keyboard | controls named + focus ring browser-gray-1920x1080@100 | pass |
| visual | home-gray-1920x1080@100 | pass |
| a11y | axe home-gray-1920x1080@100 | pass |
| layout | fixed elements inside viewport home-gray-1920x1080@100 | pass |
| layout | no clipped toolbar items home-gray-1920x1080@100 | pass |
| keyboard | controls named + focus ring home-gray-1920x1080@100 | pass |
| visual | dialog-command-search-gray-1920x1080@100 | pass |
| a11y | axe dialog-command-search-gray-1920x1080@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-gray-1920x1080@100 | pass |
| layout | no clipped toolbar items dialog-command-search-gray-1920x1080@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-gray-1920x1080@100 | pass |
| visual | settings-gray-1920x1080@100 | pass |
| a11y | axe settings-gray-1920x1080@100 | pass |
| layout | fixed elements inside viewport settings-gray-1920x1080@100 | pass |
| layout | no clipped toolbar items settings-gray-1920x1080@100 | pass |
| keyboard | controls named + focus ring settings-gray-1920x1080@100 | pass |
| visual | profile-gray-1920x1080@100 | pass |
| a11y | axe profile-gray-1920x1080@100 | pass |
| layout | fixed elements inside viewport profile-gray-1920x1080@100 | pass |
| layout | no clipped toolbar items profile-gray-1920x1080@100 | pass |
| keyboard | controls named + focus ring profile-gray-1920x1080@100 | pass |
| visual | player-gray-1920x1080@100 | pass |
| a11y | axe player-gray-1920x1080@100 | pass |
| layout | fixed elements inside viewport player-gray-1920x1080@100 | pass |
| layout | no clipped toolbar items player-gray-1920x1080@100 | pass |
| keyboard | controls named + focus ring player-gray-1920x1080@100 | pass |
| visual | video-pink-1920x1080@100 | fail |
| a11y | axe video-pink-1920x1080@100 | pass |
| layout | fixed elements inside viewport video-pink-1920x1080@100 | pass |
| layout | no clipped toolbar items video-pink-1920x1080@100 | pass |
| keyboard | controls named + focus ring video-pink-1920x1080@100 | pass |
| visual | music-pink-1920x1080@100 | pass |
| a11y | axe music-pink-1920x1080@100 | pass |
| layout | fixed elements inside viewport music-pink-1920x1080@100 | pass |
| layout | no clipped toolbar items music-pink-1920x1080@100 | pass |
| keyboard | controls named + focus ring music-pink-1920x1080@100 | pass |
| visual | combined-pink-1920x1080@100 | pass |
| a11y | axe combined-pink-1920x1080@100 | pass |
| layout | fixed elements inside viewport combined-pink-1920x1080@100 | pass |
| layout | no clipped toolbar items combined-pink-1920x1080@100 | pass |
| keyboard | controls named + focus ring combined-pink-1920x1080@100 | pass |
| visual | library-pink-1920x1080@100 | pass |
| a11y | axe library-pink-1920x1080@100 | pass |
| layout | fixed elements inside viewport library-pink-1920x1080@100 | pass |
| layout | no clipped toolbar items library-pink-1920x1080@100 | pass |
| keyboard | controls named + focus ring library-pink-1920x1080@100 | pass |
| visual | convert-pink-1920x1080@100 | pass |
| a11y | axe convert-pink-1920x1080@100 | pass |
| layout | fixed elements inside viewport convert-pink-1920x1080@100 | pass |
| layout | no clipped toolbar items convert-pink-1920x1080@100 | pass |
| keyboard | controls named + focus ring convert-pink-1920x1080@100 | pass |
| visual | split-pink-1920x1080@100 | pass |
| a11y | axe split-pink-1920x1080@100 | pass |
| layout | fixed elements inside viewport split-pink-1920x1080@100 | pass |
| layout | no clipped toolbar items split-pink-1920x1080@100 | pass |
| keyboard | controls named + focus ring split-pink-1920x1080@100 | pass |
| visual | jobs-pink-1920x1080@100 | pass |
| a11y | axe jobs-pink-1920x1080@100 | pass |
| layout | fixed elements inside viewport jobs-pink-1920x1080@100 | pass |
| layout | no clipped toolbar items jobs-pink-1920x1080@100 | pass |
| keyboard | controls named + focus ring jobs-pink-1920x1080@100 | pass |
| visual | browser-pink-1920x1080@100 | pass |
| a11y | axe browser-pink-1920x1080@100 | pass |
| layout | fixed elements inside viewport browser-pink-1920x1080@100 | pass |
| layout | no clipped toolbar items browser-pink-1920x1080@100 | pass |
| keyboard | controls named + focus ring browser-pink-1920x1080@100 | pass |
| visual | home-pink-1920x1080@100 | pass |
| a11y | axe home-pink-1920x1080@100 | pass |
| layout | fixed elements inside viewport home-pink-1920x1080@100 | pass |
| layout | no clipped toolbar items home-pink-1920x1080@100 | pass |
| keyboard | controls named + focus ring home-pink-1920x1080@100 | pass |
| visual | dialog-command-search-pink-1920x1080@100 | pass |
| a11y | axe dialog-command-search-pink-1920x1080@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-pink-1920x1080@100 | pass |
| layout | no clipped toolbar items dialog-command-search-pink-1920x1080@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-pink-1920x1080@100 | pass |
| visual | settings-pink-1920x1080@100 | pass |
| a11y | axe settings-pink-1920x1080@100 | pass |
| layout | fixed elements inside viewport settings-pink-1920x1080@100 | pass |
| layout | no clipped toolbar items settings-pink-1920x1080@100 | pass |
| keyboard | controls named + focus ring settings-pink-1920x1080@100 | pass |
| visual | profile-pink-1920x1080@100 | pass |
| a11y | axe profile-pink-1920x1080@100 | pass |
| layout | fixed elements inside viewport profile-pink-1920x1080@100 | pass |
| layout | no clipped toolbar items profile-pink-1920x1080@100 | pass |
| keyboard | controls named + focus ring profile-pink-1920x1080@100 | pass |
| visual | player-pink-1920x1080@100 | pass |
| a11y | axe player-pink-1920x1080@100 | pass |
| layout | fixed elements inside viewport player-pink-1920x1080@100 | pass |
| layout | no clipped toolbar items player-pink-1920x1080@100 | pass |
| keyboard | controls named + focus ring player-pink-1920x1080@100 | pass |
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
| visual | home-hc-1920x1080@100 | pass |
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
| visual | video-hc-light-1920x1080@100 | fail |
| a11y | axe video-hc-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport video-hc-light-1920x1080@100 | pass |
| layout | no clipped toolbar items video-hc-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring video-hc-light-1920x1080@100 | pass |
| visual | music-hc-light-1920x1080@100 | pass |
| a11y | axe music-hc-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport music-hc-light-1920x1080@100 | pass |
| layout | no clipped toolbar items music-hc-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring music-hc-light-1920x1080@100 | pass |
| visual | combined-hc-light-1920x1080@100 | pass |
| a11y | axe combined-hc-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport combined-hc-light-1920x1080@100 | pass |
| layout | no clipped toolbar items combined-hc-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring combined-hc-light-1920x1080@100 | pass |
| visual | library-hc-light-1920x1080@100 | pass |
| a11y | axe library-hc-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport library-hc-light-1920x1080@100 | pass |
| layout | no clipped toolbar items library-hc-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring library-hc-light-1920x1080@100 | pass |
| visual | convert-hc-light-1920x1080@100 | pass |
| a11y | axe convert-hc-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport convert-hc-light-1920x1080@100 | pass |
| layout | no clipped toolbar items convert-hc-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring convert-hc-light-1920x1080@100 | pass |
| visual | split-hc-light-1920x1080@100 | pass |
| a11y | axe split-hc-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport split-hc-light-1920x1080@100 | pass |
| layout | no clipped toolbar items split-hc-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring split-hc-light-1920x1080@100 | pass |
| visual | jobs-hc-light-1920x1080@100 | pass |
| a11y | axe jobs-hc-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport jobs-hc-light-1920x1080@100 | pass |
| layout | no clipped toolbar items jobs-hc-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring jobs-hc-light-1920x1080@100 | pass |
| visual | browser-hc-light-1920x1080@100 | pass |
| a11y | axe browser-hc-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport browser-hc-light-1920x1080@100 | pass |
| layout | no clipped toolbar items browser-hc-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring browser-hc-light-1920x1080@100 | pass |
| visual | home-hc-light-1920x1080@100 | pass |
| a11y | axe home-hc-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport home-hc-light-1920x1080@100 | pass |
| layout | no clipped toolbar items home-hc-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring home-hc-light-1920x1080@100 | pass |
| visual | dialog-command-search-hc-light-1920x1080@100 | pass |
| a11y | axe dialog-command-search-hc-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-hc-light-1920x1080@100 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-light-1920x1080@100 | pass |
| visual | settings-hc-light-1920x1080@100 | pass |
| a11y | axe settings-hc-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport settings-hc-light-1920x1080@100 | pass |
| layout | no clipped toolbar items settings-hc-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring settings-hc-light-1920x1080@100 | pass |
| visual | profile-hc-light-1920x1080@100 | pass |
| a11y | axe profile-hc-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport profile-hc-light-1920x1080@100 | pass |
| layout | no clipped toolbar items profile-hc-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring profile-hc-light-1920x1080@100 | pass |
| visual | player-hc-light-1920x1080@100 | pass |
| a11y | axe player-hc-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport player-hc-light-1920x1080@100 | pass |
| layout | no clipped toolbar items player-hc-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring player-hc-light-1920x1080@100 | pass |
| visual | gallery-mirage-1920x1080@100 | pass |
| visual | gallery-studio-1920x1080@100 | pass |
| visual | gallery-hardware-1920x1080@100 | pass |
| visual | gallery-light-1920x1080@100 | pass |
| visual | gallery-gray-1920x1080@100 | pass |
| visual | gallery-pink-1920x1080@100 | pass |
| visual | gallery-hc-1920x1080@100 | pass |
| visual | gallery-hc-light-1920x1080@100 | fail |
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
| visual | home-mirage-1920x1080@150 | pass |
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
| visual | video-studio-1920x1080@150 | fail |
| layout | fixed elements inside viewport video-studio-1920x1080@150 | pass |
| layout | no clipped toolbar items video-studio-1920x1080@150 | pass |
| keyboard | controls named + focus ring video-studio-1920x1080@150 | pass |
| visual | music-studio-1920x1080@150 | pass |
| layout | fixed elements inside viewport music-studio-1920x1080@150 | pass |
| layout | no clipped toolbar items music-studio-1920x1080@150 | pass |
| keyboard | controls named + focus ring music-studio-1920x1080@150 | pass |
| visual | combined-studio-1920x1080@150 | pass |
| layout | fixed elements inside viewport combined-studio-1920x1080@150 | pass |
| layout | no clipped toolbar items combined-studio-1920x1080@150 | pass |
| keyboard | controls named + focus ring combined-studio-1920x1080@150 | pass |
| visual | library-studio-1920x1080@150 | pass |
| layout | fixed elements inside viewport library-studio-1920x1080@150 | pass |
| layout | no clipped toolbar items library-studio-1920x1080@150 | pass |
| keyboard | controls named + focus ring library-studio-1920x1080@150 | pass |
| visual | convert-studio-1920x1080@150 | pass |
| layout | fixed elements inside viewport convert-studio-1920x1080@150 | pass |
| layout | no clipped toolbar items convert-studio-1920x1080@150 | pass |
| keyboard | controls named + focus ring convert-studio-1920x1080@150 | pass |
| visual | split-studio-1920x1080@150 | pass |
| layout | fixed elements inside viewport split-studio-1920x1080@150 | pass |
| layout | no clipped toolbar items split-studio-1920x1080@150 | pass |
| keyboard | controls named + focus ring split-studio-1920x1080@150 | pass |
| visual | jobs-studio-1920x1080@150 | pass |
| layout | fixed elements inside viewport jobs-studio-1920x1080@150 | pass |
| layout | no clipped toolbar items jobs-studio-1920x1080@150 | pass |
| keyboard | controls named + focus ring jobs-studio-1920x1080@150 | pass |
| visual | browser-studio-1920x1080@150 | pass |
| layout | fixed elements inside viewport browser-studio-1920x1080@150 | pass |
| layout | no clipped toolbar items browser-studio-1920x1080@150 | pass |
| keyboard | controls named + focus ring browser-studio-1920x1080@150 | pass |
| visual | home-studio-1920x1080@150 | pass |
| layout | fixed elements inside viewport home-studio-1920x1080@150 | pass |
| layout | no clipped toolbar items home-studio-1920x1080@150 | pass |
| keyboard | controls named + focus ring home-studio-1920x1080@150 | pass |
| visual | dialog-command-search-studio-1920x1080@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-studio-1920x1080@150 | pass |
| layout | no clipped toolbar items dialog-command-search-studio-1920x1080@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-studio-1920x1080@150 | pass |
| visual | settings-studio-1920x1080@150 | pass |
| layout | fixed elements inside viewport settings-studio-1920x1080@150 | pass |
| layout | no clipped toolbar items settings-studio-1920x1080@150 | pass |
| keyboard | controls named + focus ring settings-studio-1920x1080@150 | pass |
| visual | profile-studio-1920x1080@150 | pass |
| layout | fixed elements inside viewport profile-studio-1920x1080@150 | pass |
| layout | no clipped toolbar items profile-studio-1920x1080@150 | pass |
| keyboard | controls named + focus ring profile-studio-1920x1080@150 | pass |
| visual | player-studio-1920x1080@150 | pass |
| layout | fixed elements inside viewport player-studio-1920x1080@150 | pass |
| layout | no clipped toolbar items player-studio-1920x1080@150 | pass |
| keyboard | controls named + focus ring player-studio-1920x1080@150 | pass |
| visual | video-hardware-1920x1080@150 | fail |
| layout | fixed elements inside viewport video-hardware-1920x1080@150 | pass |
| layout | no clipped toolbar items video-hardware-1920x1080@150 | pass |
| keyboard | controls named + focus ring video-hardware-1920x1080@150 | pass |
| visual | music-hardware-1920x1080@150 | pass |
| layout | fixed elements inside viewport music-hardware-1920x1080@150 | pass |
| layout | no clipped toolbar items music-hardware-1920x1080@150 | pass |
| keyboard | controls named + focus ring music-hardware-1920x1080@150 | pass |
| visual | combined-hardware-1920x1080@150 | pass |
| layout | fixed elements inside viewport combined-hardware-1920x1080@150 | pass |
| layout | no clipped toolbar items combined-hardware-1920x1080@150 | pass |
| keyboard | controls named + focus ring combined-hardware-1920x1080@150 | pass |
| visual | library-hardware-1920x1080@150 | pass |
| layout | fixed elements inside viewport library-hardware-1920x1080@150 | pass |
| layout | no clipped toolbar items library-hardware-1920x1080@150 | pass |
| keyboard | controls named + focus ring library-hardware-1920x1080@150 | pass |
| visual | convert-hardware-1920x1080@150 | pass |
| layout | fixed elements inside viewport convert-hardware-1920x1080@150 | pass |
| layout | no clipped toolbar items convert-hardware-1920x1080@150 | pass |
| keyboard | controls named + focus ring convert-hardware-1920x1080@150 | pass |
| visual | split-hardware-1920x1080@150 | pass |
| layout | fixed elements inside viewport split-hardware-1920x1080@150 | pass |
| layout | no clipped toolbar items split-hardware-1920x1080@150 | pass |
| keyboard | controls named + focus ring split-hardware-1920x1080@150 | pass |
| visual | jobs-hardware-1920x1080@150 | pass |
| layout | fixed elements inside viewport jobs-hardware-1920x1080@150 | pass |
| layout | no clipped toolbar items jobs-hardware-1920x1080@150 | pass |
| keyboard | controls named + focus ring jobs-hardware-1920x1080@150 | pass |
| visual | browser-hardware-1920x1080@150 | pass |
| layout | fixed elements inside viewport browser-hardware-1920x1080@150 | pass |
| layout | no clipped toolbar items browser-hardware-1920x1080@150 | pass |
| keyboard | controls named + focus ring browser-hardware-1920x1080@150 | pass |
| visual | home-hardware-1920x1080@150 | pass |
| layout | fixed elements inside viewport home-hardware-1920x1080@150 | pass |
| layout | no clipped toolbar items home-hardware-1920x1080@150 | pass |
| keyboard | controls named + focus ring home-hardware-1920x1080@150 | pass |
| visual | dialog-command-search-hardware-1920x1080@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-hardware-1920x1080@150 | pass |
| layout | no clipped toolbar items dialog-command-search-hardware-1920x1080@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-hardware-1920x1080@150 | pass |
| visual | settings-hardware-1920x1080@150 | pass |
| layout | fixed elements inside viewport settings-hardware-1920x1080@150 | pass |
| layout | no clipped toolbar items settings-hardware-1920x1080@150 | pass |
| keyboard | controls named + focus ring settings-hardware-1920x1080@150 | pass |
| visual | profile-hardware-1920x1080@150 | pass |
| layout | fixed elements inside viewport profile-hardware-1920x1080@150 | pass |
| layout | no clipped toolbar items profile-hardware-1920x1080@150 | pass |
| keyboard | controls named + focus ring profile-hardware-1920x1080@150 | pass |
| visual | player-hardware-1920x1080@150 | pass |
| layout | fixed elements inside viewport player-hardware-1920x1080@150 | pass |
| layout | no clipped toolbar items player-hardware-1920x1080@150 | pass |
| keyboard | controls named + focus ring player-hardware-1920x1080@150 | pass |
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
| visual | home-light-1920x1080@150 | pass |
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
| visual | video-gray-1920x1080@150 | fail |
| layout | fixed elements inside viewport video-gray-1920x1080@150 | pass |
| layout | no clipped toolbar items video-gray-1920x1080@150 | pass |
| keyboard | controls named + focus ring video-gray-1920x1080@150 | pass |
| visual | music-gray-1920x1080@150 | pass |
| layout | fixed elements inside viewport music-gray-1920x1080@150 | pass |
| layout | no clipped toolbar items music-gray-1920x1080@150 | pass |
| keyboard | controls named + focus ring music-gray-1920x1080@150 | pass |
| visual | combined-gray-1920x1080@150 | pass |
| layout | fixed elements inside viewport combined-gray-1920x1080@150 | pass |
| layout | no clipped toolbar items combined-gray-1920x1080@150 | pass |
| keyboard | controls named + focus ring combined-gray-1920x1080@150 | pass |
| visual | library-gray-1920x1080@150 | pass |
| layout | fixed elements inside viewport library-gray-1920x1080@150 | pass |
| layout | no clipped toolbar items library-gray-1920x1080@150 | pass |
| keyboard | controls named + focus ring library-gray-1920x1080@150 | pass |
| visual | convert-gray-1920x1080@150 | pass |
| layout | fixed elements inside viewport convert-gray-1920x1080@150 | pass |
| layout | no clipped toolbar items convert-gray-1920x1080@150 | pass |
| keyboard | controls named + focus ring convert-gray-1920x1080@150 | pass |
| visual | split-gray-1920x1080@150 | pass |
| layout | fixed elements inside viewport split-gray-1920x1080@150 | pass |
| layout | no clipped toolbar items split-gray-1920x1080@150 | pass |
| keyboard | controls named + focus ring split-gray-1920x1080@150 | pass |
| visual | jobs-gray-1920x1080@150 | pass |
| layout | fixed elements inside viewport jobs-gray-1920x1080@150 | pass |
| layout | no clipped toolbar items jobs-gray-1920x1080@150 | pass |
| keyboard | controls named + focus ring jobs-gray-1920x1080@150 | pass |
| visual | browser-gray-1920x1080@150 | pass |
| layout | fixed elements inside viewport browser-gray-1920x1080@150 | pass |
| layout | no clipped toolbar items browser-gray-1920x1080@150 | pass |
| keyboard | controls named + focus ring browser-gray-1920x1080@150 | pass |
| visual | home-gray-1920x1080@150 | pass |
| layout | fixed elements inside viewport home-gray-1920x1080@150 | pass |
| layout | no clipped toolbar items home-gray-1920x1080@150 | pass |
| keyboard | controls named + focus ring home-gray-1920x1080@150 | pass |
| visual | dialog-command-search-gray-1920x1080@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-gray-1920x1080@150 | pass |
| layout | no clipped toolbar items dialog-command-search-gray-1920x1080@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-gray-1920x1080@150 | pass |
| visual | settings-gray-1920x1080@150 | pass |
| layout | fixed elements inside viewport settings-gray-1920x1080@150 | pass |
| layout | no clipped toolbar items settings-gray-1920x1080@150 | pass |
| keyboard | controls named + focus ring settings-gray-1920x1080@150 | pass |
| visual | profile-gray-1920x1080@150 | pass |
| layout | fixed elements inside viewport profile-gray-1920x1080@150 | pass |
| layout | no clipped toolbar items profile-gray-1920x1080@150 | pass |
| keyboard | controls named + focus ring profile-gray-1920x1080@150 | pass |
| visual | player-gray-1920x1080@150 | pass |
| layout | fixed elements inside viewport player-gray-1920x1080@150 | pass |
| layout | no clipped toolbar items player-gray-1920x1080@150 | pass |
| keyboard | controls named + focus ring player-gray-1920x1080@150 | pass |
| visual | video-pink-1920x1080@150 | fail |
| layout | fixed elements inside viewport video-pink-1920x1080@150 | pass |
| layout | no clipped toolbar items video-pink-1920x1080@150 | pass |
| keyboard | controls named + focus ring video-pink-1920x1080@150 | pass |
| visual | music-pink-1920x1080@150 | pass |
| layout | fixed elements inside viewport music-pink-1920x1080@150 | pass |
| layout | no clipped toolbar items music-pink-1920x1080@150 | pass |
| keyboard | controls named + focus ring music-pink-1920x1080@150 | pass |
| visual | combined-pink-1920x1080@150 | pass |
| layout | fixed elements inside viewport combined-pink-1920x1080@150 | pass |
| layout | no clipped toolbar items combined-pink-1920x1080@150 | pass |
| keyboard | controls named + focus ring combined-pink-1920x1080@150 | pass |
| visual | library-pink-1920x1080@150 | pass |
| layout | fixed elements inside viewport library-pink-1920x1080@150 | pass |
| layout | no clipped toolbar items library-pink-1920x1080@150 | pass |
| keyboard | controls named + focus ring library-pink-1920x1080@150 | pass |
| visual | convert-pink-1920x1080@150 | pass |
| layout | fixed elements inside viewport convert-pink-1920x1080@150 | pass |
| layout | no clipped toolbar items convert-pink-1920x1080@150 | pass |
| keyboard | controls named + focus ring convert-pink-1920x1080@150 | pass |
| visual | split-pink-1920x1080@150 | pass |
| layout | fixed elements inside viewport split-pink-1920x1080@150 | pass |
| layout | no clipped toolbar items split-pink-1920x1080@150 | pass |
| keyboard | controls named + focus ring split-pink-1920x1080@150 | pass |
| visual | jobs-pink-1920x1080@150 | pass |
| layout | fixed elements inside viewport jobs-pink-1920x1080@150 | pass |
| layout | no clipped toolbar items jobs-pink-1920x1080@150 | pass |
| keyboard | controls named + focus ring jobs-pink-1920x1080@150 | pass |
| visual | browser-pink-1920x1080@150 | pass |
| layout | fixed elements inside viewport browser-pink-1920x1080@150 | pass |
| layout | no clipped toolbar items browser-pink-1920x1080@150 | pass |
| keyboard | controls named + focus ring browser-pink-1920x1080@150 | pass |
| visual | home-pink-1920x1080@150 | pass |
| layout | fixed elements inside viewport home-pink-1920x1080@150 | pass |
| layout | no clipped toolbar items home-pink-1920x1080@150 | pass |
| keyboard | controls named + focus ring home-pink-1920x1080@150 | pass |
| visual | dialog-command-search-pink-1920x1080@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-pink-1920x1080@150 | pass |
| layout | no clipped toolbar items dialog-command-search-pink-1920x1080@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-pink-1920x1080@150 | pass |
| visual | settings-pink-1920x1080@150 | pass |
| layout | fixed elements inside viewport settings-pink-1920x1080@150 | pass |
| layout | no clipped toolbar items settings-pink-1920x1080@150 | pass |
| keyboard | controls named + focus ring settings-pink-1920x1080@150 | pass |
| visual | profile-pink-1920x1080@150 | pass |
| layout | fixed elements inside viewport profile-pink-1920x1080@150 | pass |
| layout | no clipped toolbar items profile-pink-1920x1080@150 | pass |
| keyboard | controls named + focus ring profile-pink-1920x1080@150 | pass |
| visual | player-pink-1920x1080@150 | pass |
| layout | fixed elements inside viewport player-pink-1920x1080@150 | pass |
| layout | no clipped toolbar items player-pink-1920x1080@150 | pass |
| keyboard | controls named + focus ring player-pink-1920x1080@150 | pass |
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
| visual | home-hc-1920x1080@150 | pass |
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
| visual | video-hc-light-1920x1080@150 | fail |
| layout | fixed elements inside viewport video-hc-light-1920x1080@150 | pass |
| layout | no clipped toolbar items video-hc-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring video-hc-light-1920x1080@150 | pass |
| visual | music-hc-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport music-hc-light-1920x1080@150 | pass |
| layout | no clipped toolbar items music-hc-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring music-hc-light-1920x1080@150 | pass |
| visual | combined-hc-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport combined-hc-light-1920x1080@150 | pass |
| layout | no clipped toolbar items combined-hc-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring combined-hc-light-1920x1080@150 | pass |
| visual | library-hc-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport library-hc-light-1920x1080@150 | pass |
| layout | no clipped toolbar items library-hc-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring library-hc-light-1920x1080@150 | pass |
| visual | convert-hc-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport convert-hc-light-1920x1080@150 | pass |
| layout | no clipped toolbar items convert-hc-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring convert-hc-light-1920x1080@150 | pass |
| visual | split-hc-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport split-hc-light-1920x1080@150 | pass |
| layout | no clipped toolbar items split-hc-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring split-hc-light-1920x1080@150 | pass |
| visual | jobs-hc-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport jobs-hc-light-1920x1080@150 | pass |
| layout | no clipped toolbar items jobs-hc-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring jobs-hc-light-1920x1080@150 | pass |
| visual | browser-hc-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport browser-hc-light-1920x1080@150 | pass |
| layout | no clipped toolbar items browser-hc-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring browser-hc-light-1920x1080@150 | pass |
| visual | home-hc-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport home-hc-light-1920x1080@150 | pass |
| layout | no clipped toolbar items home-hc-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring home-hc-light-1920x1080@150 | pass |
| visual | dialog-command-search-hc-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-hc-light-1920x1080@150 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-light-1920x1080@150 | pass |
| visual | settings-hc-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport settings-hc-light-1920x1080@150 | pass |
| layout | no clipped toolbar items settings-hc-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring settings-hc-light-1920x1080@150 | pass |
| visual | profile-hc-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport profile-hc-light-1920x1080@150 | pass |
| layout | no clipped toolbar items profile-hc-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring profile-hc-light-1920x1080@150 | pass |
| visual | player-hc-light-1920x1080@150 | pass |
| layout | fixed elements inside viewport player-hc-light-1920x1080@150 | pass |
| layout | no clipped toolbar items player-hc-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring player-hc-light-1920x1080@150 | pass |
| visual | gallery-mirage-1920x1080@150 | pass |
| visual | gallery-studio-1920x1080@150 | pass |
| visual | gallery-hardware-1920x1080@150 | pass |
| visual | gallery-light-1920x1080@150 | pass |
| visual | gallery-gray-1920x1080@150 | pass |
| visual | gallery-pink-1920x1080@150 | pass |
| visual | gallery-hc-1920x1080@150 | pass |
| visual | gallery-hc-light-1920x1080@150 | pass |
| visual | video-mirage-3440x1440@100 | fail |
| a11y | axe video-mirage-3440x1440@100 | pass |
| layout | fixed elements inside viewport video-mirage-3440x1440@100 | pass |
| layout | no clipped toolbar items video-mirage-3440x1440@100 | pass |
| keyboard | controls named + focus ring video-mirage-3440x1440@100 | pass |
| visual | music-mirage-3440x1440@100 | pass |
| a11y | axe music-mirage-3440x1440@100 | pass |
| layout | fixed elements inside viewport music-mirage-3440x1440@100 | pass |
| layout | no clipped toolbar items music-mirage-3440x1440@100 | pass |
| keyboard | controls named + focus ring music-mirage-3440x1440@100 | pass |
| visual | combined-mirage-3440x1440@100 | pass |
| a11y | axe combined-mirage-3440x1440@100 | pass |
| layout | fixed elements inside viewport combined-mirage-3440x1440@100 | pass |
| layout | no clipped toolbar items combined-mirage-3440x1440@100 | pass |
| keyboard | controls named + focus ring combined-mirage-3440x1440@100 | pass |
| visual | library-mirage-3440x1440@100 | pass |
| a11y | axe library-mirage-3440x1440@100 | pass |
| layout | fixed elements inside viewport library-mirage-3440x1440@100 | pass |
| layout | no clipped toolbar items library-mirage-3440x1440@100 | pass |
| keyboard | controls named + focus ring library-mirage-3440x1440@100 | pass |
| visual | convert-mirage-3440x1440@100 | pass |
| a11y | axe convert-mirage-3440x1440@100 | pass |
| layout | fixed elements inside viewport convert-mirage-3440x1440@100 | pass |
| layout | no clipped toolbar items convert-mirage-3440x1440@100 | pass |
| keyboard | controls named + focus ring convert-mirage-3440x1440@100 | pass |
| visual | split-mirage-3440x1440@100 | pass |
| a11y | axe split-mirage-3440x1440@100 | pass |
| layout | fixed elements inside viewport split-mirage-3440x1440@100 | pass |
| layout | no clipped toolbar items split-mirage-3440x1440@100 | pass |
| keyboard | controls named + focus ring split-mirage-3440x1440@100 | pass |
| visual | jobs-mirage-3440x1440@100 | pass |
| a11y | axe jobs-mirage-3440x1440@100 | pass |
| layout | fixed elements inside viewport jobs-mirage-3440x1440@100 | pass |
| layout | no clipped toolbar items jobs-mirage-3440x1440@100 | pass |
| keyboard | controls named + focus ring jobs-mirage-3440x1440@100 | pass |
| visual | browser-mirage-3440x1440@100 | pass |
| a11y | axe browser-mirage-3440x1440@100 | pass |
| layout | fixed elements inside viewport browser-mirage-3440x1440@100 | pass |
| layout | no clipped toolbar items browser-mirage-3440x1440@100 | pass |
| keyboard | controls named + focus ring browser-mirage-3440x1440@100 | pass |
| visual | home-mirage-3440x1440@100 | pass |
| a11y | axe home-mirage-3440x1440@100 | pass |
| layout | fixed elements inside viewport home-mirage-3440x1440@100 | pass |
| layout | no clipped toolbar items home-mirage-3440x1440@100 | pass |
| keyboard | controls named + focus ring home-mirage-3440x1440@100 | pass |
| visual | dialog-command-search-mirage-3440x1440@100 | pass |
| a11y | axe dialog-command-search-mirage-3440x1440@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-mirage-3440x1440@100 | pass |
| layout | no clipped toolbar items dialog-command-search-mirage-3440x1440@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-mirage-3440x1440@100 | pass |
| visual | settings-mirage-3440x1440@100 | pass |
| a11y | axe settings-mirage-3440x1440@100 | pass |
| layout | fixed elements inside viewport settings-mirage-3440x1440@100 | pass |
| layout | no clipped toolbar items settings-mirage-3440x1440@100 | pass |
| keyboard | controls named + focus ring settings-mirage-3440x1440@100 | pass |
| visual | profile-mirage-3440x1440@100 | pass |
| a11y | axe profile-mirage-3440x1440@100 | pass |
| layout | fixed elements inside viewport profile-mirage-3440x1440@100 | pass |
| layout | no clipped toolbar items profile-mirage-3440x1440@100 | pass |
| keyboard | controls named + focus ring profile-mirage-3440x1440@100 | pass |
| visual | player-mirage-3440x1440@100 | pass |
| a11y | axe player-mirage-3440x1440@100 | pass |
| layout | fixed elements inside viewport player-mirage-3440x1440@100 | pass |
| layout | no clipped toolbar items player-mirage-3440x1440@100 | pass |
| keyboard | controls named + focus ring player-mirage-3440x1440@100 | pass |
| visual | video-studio-3440x1440@100 | fail |
| a11y | axe video-studio-3440x1440@100 | pass |
| layout | fixed elements inside viewport video-studio-3440x1440@100 | pass |
| layout | no clipped toolbar items video-studio-3440x1440@100 | pass |
| keyboard | controls named + focus ring video-studio-3440x1440@100 | pass |
| visual | music-studio-3440x1440@100 | pass |
| a11y | axe music-studio-3440x1440@100 | pass |
| layout | fixed elements inside viewport music-studio-3440x1440@100 | pass |
| layout | no clipped toolbar items music-studio-3440x1440@100 | pass |
| keyboard | controls named + focus ring music-studio-3440x1440@100 | pass |
| visual | combined-studio-3440x1440@100 | pass |
| a11y | axe combined-studio-3440x1440@100 | pass |
| layout | fixed elements inside viewport combined-studio-3440x1440@100 | pass |
| layout | no clipped toolbar items combined-studio-3440x1440@100 | pass |
| keyboard | controls named + focus ring combined-studio-3440x1440@100 | pass |
| visual | library-studio-3440x1440@100 | pass |
| a11y | axe library-studio-3440x1440@100 | pass |
| layout | fixed elements inside viewport library-studio-3440x1440@100 | pass |
| layout | no clipped toolbar items library-studio-3440x1440@100 | pass |
| keyboard | controls named + focus ring library-studio-3440x1440@100 | pass |
| visual | convert-studio-3440x1440@100 | pass |
| a11y | axe convert-studio-3440x1440@100 | pass |
| layout | fixed elements inside viewport convert-studio-3440x1440@100 | pass |
| layout | no clipped toolbar items convert-studio-3440x1440@100 | pass |
| keyboard | controls named + focus ring convert-studio-3440x1440@100 | pass |
| visual | split-studio-3440x1440@100 | pass |
| a11y | axe split-studio-3440x1440@100 | pass |
| layout | fixed elements inside viewport split-studio-3440x1440@100 | pass |
| layout | no clipped toolbar items split-studio-3440x1440@100 | pass |
| keyboard | controls named + focus ring split-studio-3440x1440@100 | pass |
| visual | jobs-studio-3440x1440@100 | pass |
| a11y | axe jobs-studio-3440x1440@100 | pass |
| layout | fixed elements inside viewport jobs-studio-3440x1440@100 | pass |
| layout | no clipped toolbar items jobs-studio-3440x1440@100 | pass |
| keyboard | controls named + focus ring jobs-studio-3440x1440@100 | pass |
| visual | browser-studio-3440x1440@100 | pass |
| a11y | axe browser-studio-3440x1440@100 | pass |
| layout | fixed elements inside viewport browser-studio-3440x1440@100 | pass |
| layout | no clipped toolbar items browser-studio-3440x1440@100 | pass |
| keyboard | controls named + focus ring browser-studio-3440x1440@100 | pass |
| visual | home-studio-3440x1440@100 | pass |
| a11y | axe home-studio-3440x1440@100 | pass |
| layout | fixed elements inside viewport home-studio-3440x1440@100 | pass |
| layout | no clipped toolbar items home-studio-3440x1440@100 | pass |
| keyboard | controls named + focus ring home-studio-3440x1440@100 | pass |
| visual | dialog-command-search-studio-3440x1440@100 | pass |
| a11y | axe dialog-command-search-studio-3440x1440@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-studio-3440x1440@100 | pass |
| layout | no clipped toolbar items dialog-command-search-studio-3440x1440@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-studio-3440x1440@100 | pass |
| visual | settings-studio-3440x1440@100 | pass |
| a11y | axe settings-studio-3440x1440@100 | pass |
| layout | fixed elements inside viewport settings-studio-3440x1440@100 | pass |
| layout | no clipped toolbar items settings-studio-3440x1440@100 | pass |
| keyboard | controls named + focus ring settings-studio-3440x1440@100 | pass |
| visual | profile-studio-3440x1440@100 | pass |
| a11y | axe profile-studio-3440x1440@100 | pass |
| layout | fixed elements inside viewport profile-studio-3440x1440@100 | pass |
| layout | no clipped toolbar items profile-studio-3440x1440@100 | pass |
| keyboard | controls named + focus ring profile-studio-3440x1440@100 | pass |
| visual | player-studio-3440x1440@100 | pass |
| a11y | axe player-studio-3440x1440@100 | pass |
| layout | fixed elements inside viewport player-studio-3440x1440@100 | pass |
| layout | no clipped toolbar items player-studio-3440x1440@100 | pass |
| keyboard | controls named + focus ring player-studio-3440x1440@100 | pass |
| visual | video-hardware-3440x1440@100 | fail |
| a11y | axe video-hardware-3440x1440@100 | pass |
| layout | fixed elements inside viewport video-hardware-3440x1440@100 | pass |
| layout | no clipped toolbar items video-hardware-3440x1440@100 | pass |
| keyboard | controls named + focus ring video-hardware-3440x1440@100 | pass |
| visual | music-hardware-3440x1440@100 | pass |
| a11y | axe music-hardware-3440x1440@100 | pass |
| layout | fixed elements inside viewport music-hardware-3440x1440@100 | pass |
| layout | no clipped toolbar items music-hardware-3440x1440@100 | pass |
| keyboard | controls named + focus ring music-hardware-3440x1440@100 | pass |
| visual | combined-hardware-3440x1440@100 | pass |
| a11y | axe combined-hardware-3440x1440@100 | pass |
| layout | fixed elements inside viewport combined-hardware-3440x1440@100 | pass |
| layout | no clipped toolbar items combined-hardware-3440x1440@100 | pass |
| keyboard | controls named + focus ring combined-hardware-3440x1440@100 | pass |
| visual | library-hardware-3440x1440@100 | pass |
| a11y | axe library-hardware-3440x1440@100 | pass |
| layout | fixed elements inside viewport library-hardware-3440x1440@100 | pass |
| layout | no clipped toolbar items library-hardware-3440x1440@100 | pass |
| keyboard | controls named + focus ring library-hardware-3440x1440@100 | pass |
| visual | convert-hardware-3440x1440@100 | pass |
| a11y | axe convert-hardware-3440x1440@100 | pass |
| layout | fixed elements inside viewport convert-hardware-3440x1440@100 | pass |
| layout | no clipped toolbar items convert-hardware-3440x1440@100 | pass |
| keyboard | controls named + focus ring convert-hardware-3440x1440@100 | pass |
| visual | split-hardware-3440x1440@100 | pass |
| a11y | axe split-hardware-3440x1440@100 | pass |
| layout | fixed elements inside viewport split-hardware-3440x1440@100 | pass |
| layout | no clipped toolbar items split-hardware-3440x1440@100 | pass |
| keyboard | controls named + focus ring split-hardware-3440x1440@100 | pass |
| visual | jobs-hardware-3440x1440@100 | pass |
| a11y | axe jobs-hardware-3440x1440@100 | pass |
| layout | fixed elements inside viewport jobs-hardware-3440x1440@100 | pass |
| layout | no clipped toolbar items jobs-hardware-3440x1440@100 | pass |
| keyboard | controls named + focus ring jobs-hardware-3440x1440@100 | pass |
| visual | browser-hardware-3440x1440@100 | pass |
| a11y | axe browser-hardware-3440x1440@100 | pass |
| layout | fixed elements inside viewport browser-hardware-3440x1440@100 | pass |
| layout | no clipped toolbar items browser-hardware-3440x1440@100 | pass |
| keyboard | controls named + focus ring browser-hardware-3440x1440@100 | pass |
| visual | home-hardware-3440x1440@100 | pass |
| a11y | axe home-hardware-3440x1440@100 | pass |
| layout | fixed elements inside viewport home-hardware-3440x1440@100 | pass |
| layout | no clipped toolbar items home-hardware-3440x1440@100 | pass |
| keyboard | controls named + focus ring home-hardware-3440x1440@100 | pass |
| visual | dialog-command-search-hardware-3440x1440@100 | pass |
| a11y | axe dialog-command-search-hardware-3440x1440@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-hardware-3440x1440@100 | pass |
| layout | no clipped toolbar items dialog-command-search-hardware-3440x1440@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-hardware-3440x1440@100 | pass |
| visual | settings-hardware-3440x1440@100 | pass |
| a11y | axe settings-hardware-3440x1440@100 | pass |
| layout | fixed elements inside viewport settings-hardware-3440x1440@100 | pass |
| layout | no clipped toolbar items settings-hardware-3440x1440@100 | pass |
| keyboard | controls named + focus ring settings-hardware-3440x1440@100 | pass |
| visual | profile-hardware-3440x1440@100 | pass |
| a11y | axe profile-hardware-3440x1440@100 | pass |
| layout | fixed elements inside viewport profile-hardware-3440x1440@100 | pass |
| layout | no clipped toolbar items profile-hardware-3440x1440@100 | pass |
| keyboard | controls named + focus ring profile-hardware-3440x1440@100 | pass |
| visual | player-hardware-3440x1440@100 | pass |
| a11y | axe player-hardware-3440x1440@100 | pass |
| layout | fixed elements inside viewport player-hardware-3440x1440@100 | pass |
| layout | no clipped toolbar items player-hardware-3440x1440@100 | pass |
| keyboard | controls named + focus ring player-hardware-3440x1440@100 | pass |
| visual | video-light-3440x1440@100 | fail |
| a11y | axe video-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport video-light-3440x1440@100 | pass |
| layout | no clipped toolbar items video-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring video-light-3440x1440@100 | pass |
| visual | music-light-3440x1440@100 | pass |
| a11y | axe music-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport music-light-3440x1440@100 | pass |
| layout | no clipped toolbar items music-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring music-light-3440x1440@100 | pass |
| visual | combined-light-3440x1440@100 | pass |
| a11y | axe combined-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport combined-light-3440x1440@100 | pass |
| layout | no clipped toolbar items combined-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring combined-light-3440x1440@100 | pass |
| visual | library-light-3440x1440@100 | pass |
| a11y | axe library-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport library-light-3440x1440@100 | pass |
| layout | no clipped toolbar items library-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring library-light-3440x1440@100 | pass |
| visual | convert-light-3440x1440@100 | pass |
| a11y | axe convert-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport convert-light-3440x1440@100 | pass |
| layout | no clipped toolbar items convert-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring convert-light-3440x1440@100 | pass |
| visual | split-light-3440x1440@100 | pass |
| a11y | axe split-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport split-light-3440x1440@100 | pass |
| layout | no clipped toolbar items split-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring split-light-3440x1440@100 | pass |
| visual | jobs-light-3440x1440@100 | pass |
| a11y | axe jobs-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport jobs-light-3440x1440@100 | pass |
| layout | no clipped toolbar items jobs-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring jobs-light-3440x1440@100 | pass |
| visual | browser-light-3440x1440@100 | pass |
| a11y | axe browser-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport browser-light-3440x1440@100 | pass |
| layout | no clipped toolbar items browser-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring browser-light-3440x1440@100 | pass |
| visual | home-light-3440x1440@100 | pass |
| a11y | axe home-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport home-light-3440x1440@100 | pass |
| layout | no clipped toolbar items home-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring home-light-3440x1440@100 | pass |
| visual | dialog-command-search-light-3440x1440@100 | pass |
| a11y | axe dialog-command-search-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-light-3440x1440@100 | pass |
| layout | no clipped toolbar items dialog-command-search-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-light-3440x1440@100 | pass |
| visual | settings-light-3440x1440@100 | pass |
| a11y | axe settings-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport settings-light-3440x1440@100 | pass |
| layout | no clipped toolbar items settings-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring settings-light-3440x1440@100 | pass |
| visual | profile-light-3440x1440@100 | pass |
| a11y | axe profile-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport profile-light-3440x1440@100 | pass |
| layout | no clipped toolbar items profile-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring profile-light-3440x1440@100 | pass |
| visual | player-light-3440x1440@100 | pass |
| a11y | axe player-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport player-light-3440x1440@100 | pass |
| layout | no clipped toolbar items player-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring player-light-3440x1440@100 | pass |
| visual | video-gray-3440x1440@100 | fail |
| a11y | axe video-gray-3440x1440@100 | pass |
| layout | fixed elements inside viewport video-gray-3440x1440@100 | pass |
| layout | no clipped toolbar items video-gray-3440x1440@100 | pass |
| keyboard | controls named + focus ring video-gray-3440x1440@100 | pass |
| visual | music-gray-3440x1440@100 | pass |
| a11y | axe music-gray-3440x1440@100 | pass |
| layout | fixed elements inside viewport music-gray-3440x1440@100 | pass |
| layout | no clipped toolbar items music-gray-3440x1440@100 | pass |
| keyboard | controls named + focus ring music-gray-3440x1440@100 | pass |
| visual | combined-gray-3440x1440@100 | pass |
| a11y | axe combined-gray-3440x1440@100 | pass |
| layout | fixed elements inside viewport combined-gray-3440x1440@100 | pass |
| layout | no clipped toolbar items combined-gray-3440x1440@100 | pass |
| keyboard | controls named + focus ring combined-gray-3440x1440@100 | pass |
| visual | library-gray-3440x1440@100 | pass |
| a11y | axe library-gray-3440x1440@100 | pass |
| layout | fixed elements inside viewport library-gray-3440x1440@100 | pass |
| layout | no clipped toolbar items library-gray-3440x1440@100 | pass |
| keyboard | controls named + focus ring library-gray-3440x1440@100 | pass |
| visual | convert-gray-3440x1440@100 | pass |
| a11y | axe convert-gray-3440x1440@100 | pass |
| layout | fixed elements inside viewport convert-gray-3440x1440@100 | pass |
| layout | no clipped toolbar items convert-gray-3440x1440@100 | pass |
| keyboard | controls named + focus ring convert-gray-3440x1440@100 | pass |
| visual | split-gray-3440x1440@100 | pass |
| a11y | axe split-gray-3440x1440@100 | pass |
| layout | fixed elements inside viewport split-gray-3440x1440@100 | pass |
| layout | no clipped toolbar items split-gray-3440x1440@100 | pass |
| keyboard | controls named + focus ring split-gray-3440x1440@100 | pass |
| visual | jobs-gray-3440x1440@100 | pass |
| a11y | axe jobs-gray-3440x1440@100 | pass |
| layout | fixed elements inside viewport jobs-gray-3440x1440@100 | pass |
| layout | no clipped toolbar items jobs-gray-3440x1440@100 | pass |
| keyboard | controls named + focus ring jobs-gray-3440x1440@100 | pass |
| visual | browser-gray-3440x1440@100 | pass |
| a11y | axe browser-gray-3440x1440@100 | pass |
| layout | fixed elements inside viewport browser-gray-3440x1440@100 | pass |
| layout | no clipped toolbar items browser-gray-3440x1440@100 | pass |
| keyboard | controls named + focus ring browser-gray-3440x1440@100 | pass |
| visual | home-gray-3440x1440@100 | pass |
| a11y | axe home-gray-3440x1440@100 | pass |
| layout | fixed elements inside viewport home-gray-3440x1440@100 | pass |
| layout | no clipped toolbar items home-gray-3440x1440@100 | pass |
| keyboard | controls named + focus ring home-gray-3440x1440@100 | pass |
| visual | dialog-command-search-gray-3440x1440@100 | pass |
| a11y | axe dialog-command-search-gray-3440x1440@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-gray-3440x1440@100 | pass |
| layout | no clipped toolbar items dialog-command-search-gray-3440x1440@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-gray-3440x1440@100 | pass |
| visual | settings-gray-3440x1440@100 | pass |
| a11y | axe settings-gray-3440x1440@100 | pass |
| layout | fixed elements inside viewport settings-gray-3440x1440@100 | pass |
| layout | no clipped toolbar items settings-gray-3440x1440@100 | pass |
| keyboard | controls named + focus ring settings-gray-3440x1440@100 | pass |
| visual | profile-gray-3440x1440@100 | pass |
| a11y | axe profile-gray-3440x1440@100 | pass |
| layout | fixed elements inside viewport profile-gray-3440x1440@100 | pass |
| layout | no clipped toolbar items profile-gray-3440x1440@100 | pass |
| keyboard | controls named + focus ring profile-gray-3440x1440@100 | pass |
| visual | player-gray-3440x1440@100 | pass |
| a11y | axe player-gray-3440x1440@100 | pass |
| layout | fixed elements inside viewport player-gray-3440x1440@100 | pass |
| layout | no clipped toolbar items player-gray-3440x1440@100 | pass |
| keyboard | controls named + focus ring player-gray-3440x1440@100 | pass |
| visual | video-pink-3440x1440@100 | fail |
| a11y | axe video-pink-3440x1440@100 | pass |
| layout | fixed elements inside viewport video-pink-3440x1440@100 | pass |
| layout | no clipped toolbar items video-pink-3440x1440@100 | pass |
| keyboard | controls named + focus ring video-pink-3440x1440@100 | pass |
| visual | music-pink-3440x1440@100 | pass |
| a11y | axe music-pink-3440x1440@100 | pass |
| layout | fixed elements inside viewport music-pink-3440x1440@100 | pass |
| layout | no clipped toolbar items music-pink-3440x1440@100 | pass |
| keyboard | controls named + focus ring music-pink-3440x1440@100 | pass |
| visual | combined-pink-3440x1440@100 | pass |
| a11y | axe combined-pink-3440x1440@100 | pass |
| layout | fixed elements inside viewport combined-pink-3440x1440@100 | pass |
| layout | no clipped toolbar items combined-pink-3440x1440@100 | pass |
| keyboard | controls named + focus ring combined-pink-3440x1440@100 | pass |
| visual | library-pink-3440x1440@100 | pass |
| a11y | axe library-pink-3440x1440@100 | pass |
| layout | fixed elements inside viewport library-pink-3440x1440@100 | pass |
| layout | no clipped toolbar items library-pink-3440x1440@100 | pass |
| keyboard | controls named + focus ring library-pink-3440x1440@100 | pass |
| visual | convert-pink-3440x1440@100 | pass |
| a11y | axe convert-pink-3440x1440@100 | pass |
| layout | fixed elements inside viewport convert-pink-3440x1440@100 | pass |
| layout | no clipped toolbar items convert-pink-3440x1440@100 | pass |
| keyboard | controls named + focus ring convert-pink-3440x1440@100 | pass |
| visual | split-pink-3440x1440@100 | pass |
| a11y | axe split-pink-3440x1440@100 | pass |
| layout | fixed elements inside viewport split-pink-3440x1440@100 | pass |
| layout | no clipped toolbar items split-pink-3440x1440@100 | pass |
| keyboard | controls named + focus ring split-pink-3440x1440@100 | pass |
| visual | jobs-pink-3440x1440@100 | pass |
| a11y | axe jobs-pink-3440x1440@100 | pass |
| layout | fixed elements inside viewport jobs-pink-3440x1440@100 | pass |
| layout | no clipped toolbar items jobs-pink-3440x1440@100 | pass |
| keyboard | controls named + focus ring jobs-pink-3440x1440@100 | pass |
| visual | browser-pink-3440x1440@100 | pass |
| a11y | axe browser-pink-3440x1440@100 | pass |
| layout | fixed elements inside viewport browser-pink-3440x1440@100 | pass |
| layout | no clipped toolbar items browser-pink-3440x1440@100 | pass |
| keyboard | controls named + focus ring browser-pink-3440x1440@100 | pass |
| visual | home-pink-3440x1440@100 | pass |
| a11y | axe home-pink-3440x1440@100 | pass |
| layout | fixed elements inside viewport home-pink-3440x1440@100 | pass |
| layout | no clipped toolbar items home-pink-3440x1440@100 | pass |
| keyboard | controls named + focus ring home-pink-3440x1440@100 | pass |
| visual | dialog-command-search-pink-3440x1440@100 | pass |
| a11y | axe dialog-command-search-pink-3440x1440@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-pink-3440x1440@100 | pass |
| layout | no clipped toolbar items dialog-command-search-pink-3440x1440@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-pink-3440x1440@100 | pass |
| visual | settings-pink-3440x1440@100 | pass |
| a11y | axe settings-pink-3440x1440@100 | pass |
| layout | fixed elements inside viewport settings-pink-3440x1440@100 | pass |
| layout | no clipped toolbar items settings-pink-3440x1440@100 | pass |
| keyboard | controls named + focus ring settings-pink-3440x1440@100 | pass |
| visual | profile-pink-3440x1440@100 | pass |
| a11y | axe profile-pink-3440x1440@100 | pass |
| layout | fixed elements inside viewport profile-pink-3440x1440@100 | pass |
| layout | no clipped toolbar items profile-pink-3440x1440@100 | pass |
| keyboard | controls named + focus ring profile-pink-3440x1440@100 | pass |
| visual | player-pink-3440x1440@100 | pass |
| a11y | axe player-pink-3440x1440@100 | pass |
| layout | fixed elements inside viewport player-pink-3440x1440@100 | pass |
| layout | no clipped toolbar items player-pink-3440x1440@100 | pass |
| keyboard | controls named + focus ring player-pink-3440x1440@100 | pass |
| visual | video-hc-3440x1440@100 | fail |
| a11y | axe video-hc-3440x1440@100 | pass |
| layout | fixed elements inside viewport video-hc-3440x1440@100 | pass |
| layout | no clipped toolbar items video-hc-3440x1440@100 | pass |
| keyboard | controls named + focus ring video-hc-3440x1440@100 | pass |
| visual | music-hc-3440x1440@100 | pass |
| a11y | axe music-hc-3440x1440@100 | pass |
| layout | fixed elements inside viewport music-hc-3440x1440@100 | pass |
| layout | no clipped toolbar items music-hc-3440x1440@100 | pass |
| keyboard | controls named + focus ring music-hc-3440x1440@100 | pass |
| visual | combined-hc-3440x1440@100 | pass |
| a11y | axe combined-hc-3440x1440@100 | pass |
| layout | fixed elements inside viewport combined-hc-3440x1440@100 | pass |
| layout | no clipped toolbar items combined-hc-3440x1440@100 | pass |
| keyboard | controls named + focus ring combined-hc-3440x1440@100 | pass |
| visual | library-hc-3440x1440@100 | pass |
| a11y | axe library-hc-3440x1440@100 | pass |
| layout | fixed elements inside viewport library-hc-3440x1440@100 | pass |
| layout | no clipped toolbar items library-hc-3440x1440@100 | pass |
| keyboard | controls named + focus ring library-hc-3440x1440@100 | pass |
| visual | convert-hc-3440x1440@100 | pass |
| a11y | axe convert-hc-3440x1440@100 | pass |
| layout | fixed elements inside viewport convert-hc-3440x1440@100 | pass |
| layout | no clipped toolbar items convert-hc-3440x1440@100 | pass |
| keyboard | controls named + focus ring convert-hc-3440x1440@100 | pass |
| visual | split-hc-3440x1440@100 | pass |
| a11y | axe split-hc-3440x1440@100 | pass |
| layout | fixed elements inside viewport split-hc-3440x1440@100 | pass |
| layout | no clipped toolbar items split-hc-3440x1440@100 | pass |
| keyboard | controls named + focus ring split-hc-3440x1440@100 | pass |
| visual | jobs-hc-3440x1440@100 | pass |
| a11y | axe jobs-hc-3440x1440@100 | pass |
| layout | fixed elements inside viewport jobs-hc-3440x1440@100 | pass |
| layout | no clipped toolbar items jobs-hc-3440x1440@100 | pass |
| keyboard | controls named + focus ring jobs-hc-3440x1440@100 | pass |
| visual | browser-hc-3440x1440@100 | pass |
| a11y | axe browser-hc-3440x1440@100 | pass |
| layout | fixed elements inside viewport browser-hc-3440x1440@100 | pass |
| layout | no clipped toolbar items browser-hc-3440x1440@100 | pass |
| keyboard | controls named + focus ring browser-hc-3440x1440@100 | pass |
| visual | home-hc-3440x1440@100 | pass |
| a11y | axe home-hc-3440x1440@100 | pass |
| layout | fixed elements inside viewport home-hc-3440x1440@100 | pass |
| layout | no clipped toolbar items home-hc-3440x1440@100 | pass |
| keyboard | controls named + focus ring home-hc-3440x1440@100 | pass |
| visual | dialog-command-search-hc-3440x1440@100 | pass |
| a11y | axe dialog-command-search-hc-3440x1440@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-hc-3440x1440@100 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-3440x1440@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-3440x1440@100 | pass |
| visual | settings-hc-3440x1440@100 | pass |
| a11y | axe settings-hc-3440x1440@100 | pass |
| layout | fixed elements inside viewport settings-hc-3440x1440@100 | pass |
| layout | no clipped toolbar items settings-hc-3440x1440@100 | pass |
| keyboard | controls named + focus ring settings-hc-3440x1440@100 | pass |
| visual | profile-hc-3440x1440@100 | pass |
| a11y | axe profile-hc-3440x1440@100 | pass |
| layout | fixed elements inside viewport profile-hc-3440x1440@100 | pass |
| layout | no clipped toolbar items profile-hc-3440x1440@100 | pass |
| keyboard | controls named + focus ring profile-hc-3440x1440@100 | pass |
| visual | player-hc-3440x1440@100 | pass |
| a11y | axe player-hc-3440x1440@100 | pass |
| layout | fixed elements inside viewport player-hc-3440x1440@100 | pass |
| layout | no clipped toolbar items player-hc-3440x1440@100 | pass |
| keyboard | controls named + focus ring player-hc-3440x1440@100 | pass |
| visual | video-hc-light-3440x1440@100 | fail |
| a11y | axe video-hc-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport video-hc-light-3440x1440@100 | pass |
| layout | no clipped toolbar items video-hc-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring video-hc-light-3440x1440@100 | pass |
| visual | music-hc-light-3440x1440@100 | pass |
| a11y | axe music-hc-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport music-hc-light-3440x1440@100 | pass |
| layout | no clipped toolbar items music-hc-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring music-hc-light-3440x1440@100 | pass |
| visual | combined-hc-light-3440x1440@100 | pass |
| a11y | axe combined-hc-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport combined-hc-light-3440x1440@100 | pass |
| layout | no clipped toolbar items combined-hc-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring combined-hc-light-3440x1440@100 | pass |
| visual | library-hc-light-3440x1440@100 | pass |
| a11y | axe library-hc-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport library-hc-light-3440x1440@100 | pass |
| layout | no clipped toolbar items library-hc-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring library-hc-light-3440x1440@100 | pass |
| visual | convert-hc-light-3440x1440@100 | pass |
| a11y | axe convert-hc-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport convert-hc-light-3440x1440@100 | pass |
| layout | no clipped toolbar items convert-hc-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring convert-hc-light-3440x1440@100 | pass |
| visual | split-hc-light-3440x1440@100 | pass |
| a11y | axe split-hc-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport split-hc-light-3440x1440@100 | pass |
| layout | no clipped toolbar items split-hc-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring split-hc-light-3440x1440@100 | pass |
| visual | jobs-hc-light-3440x1440@100 | pass |
| a11y | axe jobs-hc-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport jobs-hc-light-3440x1440@100 | pass |
| layout | no clipped toolbar items jobs-hc-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring jobs-hc-light-3440x1440@100 | pass |
| visual | browser-hc-light-3440x1440@100 | pass |
| a11y | axe browser-hc-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport browser-hc-light-3440x1440@100 | pass |
| layout | no clipped toolbar items browser-hc-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring browser-hc-light-3440x1440@100 | pass |
| visual | home-hc-light-3440x1440@100 | pass |
| a11y | axe home-hc-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport home-hc-light-3440x1440@100 | pass |
| layout | no clipped toolbar items home-hc-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring home-hc-light-3440x1440@100 | pass |
| visual | dialog-command-search-hc-light-3440x1440@100 | pass |
| a11y | axe dialog-command-search-hc-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport dialog-command-search-hc-light-3440x1440@100 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-light-3440x1440@100 | pass |
| visual | settings-hc-light-3440x1440@100 | pass |
| a11y | axe settings-hc-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport settings-hc-light-3440x1440@100 | pass |
| layout | no clipped toolbar items settings-hc-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring settings-hc-light-3440x1440@100 | pass |
| visual | profile-hc-light-3440x1440@100 | pass |
| a11y | axe profile-hc-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport profile-hc-light-3440x1440@100 | pass |
| layout | no clipped toolbar items profile-hc-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring profile-hc-light-3440x1440@100 | pass |
| visual | player-hc-light-3440x1440@100 | pass |
| a11y | axe player-hc-light-3440x1440@100 | pass |
| layout | fixed elements inside viewport player-hc-light-3440x1440@100 | pass |
| layout | no clipped toolbar items player-hc-light-3440x1440@100 | pass |
| keyboard | controls named + focus ring player-hc-light-3440x1440@100 | pass |
| visual | gallery-mirage-3440x1440@100 | fail |
| visual | gallery-studio-3440x1440@100 | fail |
| visual | gallery-hardware-3440x1440@100 | fail |
| visual | gallery-light-3440x1440@100 | fail |
| visual | gallery-gray-3440x1440@100 | fail |
| visual | gallery-pink-3440x1440@100 | fail |
| visual | gallery-hc-3440x1440@100 | fail |
| visual | gallery-hc-light-3440x1440@100 | fail |
| visual | video-mirage-3440x1440@150 | fail |
| layout | fixed elements inside viewport video-mirage-3440x1440@150 | pass |
| layout | no clipped toolbar items video-mirage-3440x1440@150 | pass |
| keyboard | controls named + focus ring video-mirage-3440x1440@150 | pass |
| visual | music-mirage-3440x1440@150 | pass |
| layout | fixed elements inside viewport music-mirage-3440x1440@150 | pass |
| layout | no clipped toolbar items music-mirage-3440x1440@150 | pass |
| keyboard | controls named + focus ring music-mirage-3440x1440@150 | pass |
| visual | combined-mirage-3440x1440@150 | pass |
| layout | fixed elements inside viewport combined-mirage-3440x1440@150 | pass |
| layout | no clipped toolbar items combined-mirage-3440x1440@150 | pass |
| keyboard | controls named + focus ring combined-mirage-3440x1440@150 | pass |
| visual | library-mirage-3440x1440@150 | pass |
| layout | fixed elements inside viewport library-mirage-3440x1440@150 | pass |
| layout | no clipped toolbar items library-mirage-3440x1440@150 | pass |
| keyboard | controls named + focus ring library-mirage-3440x1440@150 | pass |
| visual | convert-mirage-3440x1440@150 | pass |
| layout | fixed elements inside viewport convert-mirage-3440x1440@150 | pass |
| layout | no clipped toolbar items convert-mirage-3440x1440@150 | pass |
| keyboard | controls named + focus ring convert-mirage-3440x1440@150 | pass |
| visual | split-mirage-3440x1440@150 | pass |
| layout | fixed elements inside viewport split-mirage-3440x1440@150 | pass |
| layout | no clipped toolbar items split-mirage-3440x1440@150 | pass |
| keyboard | controls named + focus ring split-mirage-3440x1440@150 | pass |
| visual | jobs-mirage-3440x1440@150 | pass |
| layout | fixed elements inside viewport jobs-mirage-3440x1440@150 | pass |
| layout | no clipped toolbar items jobs-mirage-3440x1440@150 | pass |
| keyboard | controls named + focus ring jobs-mirage-3440x1440@150 | pass |
| visual | browser-mirage-3440x1440@150 | pass |
| layout | fixed elements inside viewport browser-mirage-3440x1440@150 | pass |
| layout | no clipped toolbar items browser-mirage-3440x1440@150 | pass |
| keyboard | controls named + focus ring browser-mirage-3440x1440@150 | pass |
| visual | home-mirage-3440x1440@150 | pass |
| layout | fixed elements inside viewport home-mirage-3440x1440@150 | pass |
| layout | no clipped toolbar items home-mirage-3440x1440@150 | pass |
| keyboard | controls named + focus ring home-mirage-3440x1440@150 | pass |
| visual | dialog-command-search-mirage-3440x1440@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-mirage-3440x1440@150 | pass |
| layout | no clipped toolbar items dialog-command-search-mirage-3440x1440@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-mirage-3440x1440@150 | pass |
| visual | settings-mirage-3440x1440@150 | pass |
| layout | fixed elements inside viewport settings-mirage-3440x1440@150 | pass |
| layout | no clipped toolbar items settings-mirage-3440x1440@150 | pass |
| keyboard | controls named + focus ring settings-mirage-3440x1440@150 | pass |
| visual | profile-mirage-3440x1440@150 | pass |
| layout | fixed elements inside viewport profile-mirage-3440x1440@150 | pass |
| layout | no clipped toolbar items profile-mirage-3440x1440@150 | pass |
| keyboard | controls named + focus ring profile-mirage-3440x1440@150 | pass |
| visual | player-mirage-3440x1440@150 | pass |
| layout | fixed elements inside viewport player-mirage-3440x1440@150 | pass |
| layout | no clipped toolbar items player-mirage-3440x1440@150 | pass |
| keyboard | controls named + focus ring player-mirage-3440x1440@150 | pass |
| visual | video-studio-3440x1440@150 | fail |
| layout | fixed elements inside viewport video-studio-3440x1440@150 | pass |
| layout | no clipped toolbar items video-studio-3440x1440@150 | pass |
| keyboard | controls named + focus ring video-studio-3440x1440@150 | pass |
| visual | music-studio-3440x1440@150 | pass |
| layout | fixed elements inside viewport music-studio-3440x1440@150 | pass |
| layout | no clipped toolbar items music-studio-3440x1440@150 | pass |
| keyboard | controls named + focus ring music-studio-3440x1440@150 | pass |
| visual | combined-studio-3440x1440@150 | pass |
| layout | fixed elements inside viewport combined-studio-3440x1440@150 | pass |
| layout | no clipped toolbar items combined-studio-3440x1440@150 | pass |
| keyboard | controls named + focus ring combined-studio-3440x1440@150 | pass |
| visual | library-studio-3440x1440@150 | pass |
| layout | fixed elements inside viewport library-studio-3440x1440@150 | pass |
| layout | no clipped toolbar items library-studio-3440x1440@150 | pass |
| keyboard | controls named + focus ring library-studio-3440x1440@150 | pass |
| visual | convert-studio-3440x1440@150 | pass |
| layout | fixed elements inside viewport convert-studio-3440x1440@150 | pass |
| layout | no clipped toolbar items convert-studio-3440x1440@150 | pass |
| keyboard | controls named + focus ring convert-studio-3440x1440@150 | pass |
| visual | split-studio-3440x1440@150 | pass |
| layout | fixed elements inside viewport split-studio-3440x1440@150 | pass |
| layout | no clipped toolbar items split-studio-3440x1440@150 | pass |
| keyboard | controls named + focus ring split-studio-3440x1440@150 | pass |
| visual | jobs-studio-3440x1440@150 | pass |
| layout | fixed elements inside viewport jobs-studio-3440x1440@150 | pass |
| layout | no clipped toolbar items jobs-studio-3440x1440@150 | pass |
| keyboard | controls named + focus ring jobs-studio-3440x1440@150 | pass |
| visual | browser-studio-3440x1440@150 | pass |
| layout | fixed elements inside viewport browser-studio-3440x1440@150 | pass |
| layout | no clipped toolbar items browser-studio-3440x1440@150 | pass |
| keyboard | controls named + focus ring browser-studio-3440x1440@150 | pass |
| visual | home-studio-3440x1440@150 | pass |
| layout | fixed elements inside viewport home-studio-3440x1440@150 | pass |
| layout | no clipped toolbar items home-studio-3440x1440@150 | pass |
| keyboard | controls named + focus ring home-studio-3440x1440@150 | pass |
| visual | dialog-command-search-studio-3440x1440@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-studio-3440x1440@150 | pass |
| layout | no clipped toolbar items dialog-command-search-studio-3440x1440@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-studio-3440x1440@150 | pass |
| visual | settings-studio-3440x1440@150 | pass |
| layout | fixed elements inside viewport settings-studio-3440x1440@150 | pass |
| layout | no clipped toolbar items settings-studio-3440x1440@150 | pass |
| keyboard | controls named + focus ring settings-studio-3440x1440@150 | pass |
| visual | profile-studio-3440x1440@150 | pass |
| layout | fixed elements inside viewport profile-studio-3440x1440@150 | pass |
| layout | no clipped toolbar items profile-studio-3440x1440@150 | pass |
| keyboard | controls named + focus ring profile-studio-3440x1440@150 | pass |
| visual | player-studio-3440x1440@150 | pass |
| layout | fixed elements inside viewport player-studio-3440x1440@150 | pass |
| layout | no clipped toolbar items player-studio-3440x1440@150 | pass |
| keyboard | controls named + focus ring player-studio-3440x1440@150 | pass |
| visual | video-hardware-3440x1440@150 | fail |
| layout | fixed elements inside viewport video-hardware-3440x1440@150 | pass |
| layout | no clipped toolbar items video-hardware-3440x1440@150 | pass |
| keyboard | controls named + focus ring video-hardware-3440x1440@150 | pass |
| visual | music-hardware-3440x1440@150 | pass |
| layout | fixed elements inside viewport music-hardware-3440x1440@150 | pass |
| layout | no clipped toolbar items music-hardware-3440x1440@150 | pass |
| keyboard | controls named + focus ring music-hardware-3440x1440@150 | pass |
| visual | combined-hardware-3440x1440@150 | pass |
| layout | fixed elements inside viewport combined-hardware-3440x1440@150 | pass |
| layout | no clipped toolbar items combined-hardware-3440x1440@150 | pass |
| keyboard | controls named + focus ring combined-hardware-3440x1440@150 | pass |
| visual | library-hardware-3440x1440@150 | pass |
| layout | fixed elements inside viewport library-hardware-3440x1440@150 | pass |
| layout | no clipped toolbar items library-hardware-3440x1440@150 | pass |
| keyboard | controls named + focus ring library-hardware-3440x1440@150 | pass |
| visual | convert-hardware-3440x1440@150 | pass |
| layout | fixed elements inside viewport convert-hardware-3440x1440@150 | pass |
| layout | no clipped toolbar items convert-hardware-3440x1440@150 | pass |
| keyboard | controls named + focus ring convert-hardware-3440x1440@150 | pass |
| visual | split-hardware-3440x1440@150 | pass |
| layout | fixed elements inside viewport split-hardware-3440x1440@150 | pass |
| layout | no clipped toolbar items split-hardware-3440x1440@150 | pass |
| keyboard | controls named + focus ring split-hardware-3440x1440@150 | pass |
| visual | jobs-hardware-3440x1440@150 | pass |
| layout | fixed elements inside viewport jobs-hardware-3440x1440@150 | pass |
| layout | no clipped toolbar items jobs-hardware-3440x1440@150 | pass |
| keyboard | controls named + focus ring jobs-hardware-3440x1440@150 | pass |
| visual | browser-hardware-3440x1440@150 | pass |
| layout | fixed elements inside viewport browser-hardware-3440x1440@150 | pass |
| layout | no clipped toolbar items browser-hardware-3440x1440@150 | pass |
| keyboard | controls named + focus ring browser-hardware-3440x1440@150 | pass |
| visual | home-hardware-3440x1440@150 | pass |
| layout | fixed elements inside viewport home-hardware-3440x1440@150 | pass |
| layout | no clipped toolbar items home-hardware-3440x1440@150 | pass |
| keyboard | controls named + focus ring home-hardware-3440x1440@150 | pass |
| visual | dialog-command-search-hardware-3440x1440@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-hardware-3440x1440@150 | pass |
| layout | no clipped toolbar items dialog-command-search-hardware-3440x1440@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-hardware-3440x1440@150 | pass |
| visual | settings-hardware-3440x1440@150 | pass |
| layout | fixed elements inside viewport settings-hardware-3440x1440@150 | pass |
| layout | no clipped toolbar items settings-hardware-3440x1440@150 | pass |
| keyboard | controls named + focus ring settings-hardware-3440x1440@150 | pass |
| visual | profile-hardware-3440x1440@150 | pass |
| layout | fixed elements inside viewport profile-hardware-3440x1440@150 | pass |
| layout | no clipped toolbar items profile-hardware-3440x1440@150 | pass |
| keyboard | controls named + focus ring profile-hardware-3440x1440@150 | pass |
| visual | player-hardware-3440x1440@150 | pass |
| layout | fixed elements inside viewport player-hardware-3440x1440@150 | pass |
| layout | no clipped toolbar items player-hardware-3440x1440@150 | pass |
| keyboard | controls named + focus ring player-hardware-3440x1440@150 | pass |
| visual | video-light-3440x1440@150 | fail |
| layout | fixed elements inside viewport video-light-3440x1440@150 | pass |
| layout | no clipped toolbar items video-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring video-light-3440x1440@150 | pass |
| visual | music-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport music-light-3440x1440@150 | pass |
| layout | no clipped toolbar items music-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring music-light-3440x1440@150 | pass |
| visual | combined-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport combined-light-3440x1440@150 | pass |
| layout | no clipped toolbar items combined-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring combined-light-3440x1440@150 | pass |
| visual | library-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport library-light-3440x1440@150 | pass |
| layout | no clipped toolbar items library-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring library-light-3440x1440@150 | pass |
| visual | convert-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport convert-light-3440x1440@150 | pass |
| layout | no clipped toolbar items convert-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring convert-light-3440x1440@150 | pass |
| visual | split-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport split-light-3440x1440@150 | pass |
| layout | no clipped toolbar items split-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring split-light-3440x1440@150 | pass |
| visual | jobs-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport jobs-light-3440x1440@150 | pass |
| layout | no clipped toolbar items jobs-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring jobs-light-3440x1440@150 | pass |
| visual | browser-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport browser-light-3440x1440@150 | pass |
| layout | no clipped toolbar items browser-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring browser-light-3440x1440@150 | pass |
| visual | home-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport home-light-3440x1440@150 | pass |
| layout | no clipped toolbar items home-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring home-light-3440x1440@150 | pass |
| visual | dialog-command-search-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-light-3440x1440@150 | pass |
| layout | no clipped toolbar items dialog-command-search-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-light-3440x1440@150 | pass |
| visual | settings-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport settings-light-3440x1440@150 | pass |
| layout | no clipped toolbar items settings-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring settings-light-3440x1440@150 | pass |
| visual | profile-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport profile-light-3440x1440@150 | pass |
| layout | no clipped toolbar items profile-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring profile-light-3440x1440@150 | pass |
| visual | player-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport player-light-3440x1440@150 | pass |
| layout | no clipped toolbar items player-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring player-light-3440x1440@150 | pass |
| visual | video-gray-3440x1440@150 | fail |
| layout | fixed elements inside viewport video-gray-3440x1440@150 | pass |
| layout | no clipped toolbar items video-gray-3440x1440@150 | pass |
| keyboard | controls named + focus ring video-gray-3440x1440@150 | pass |
| visual | music-gray-3440x1440@150 | pass |
| layout | fixed elements inside viewport music-gray-3440x1440@150 | pass |
| layout | no clipped toolbar items music-gray-3440x1440@150 | pass |
| keyboard | controls named + focus ring music-gray-3440x1440@150 | pass |
| visual | combined-gray-3440x1440@150 | pass |
| layout | fixed elements inside viewport combined-gray-3440x1440@150 | pass |
| layout | no clipped toolbar items combined-gray-3440x1440@150 | pass |
| keyboard | controls named + focus ring combined-gray-3440x1440@150 | pass |
| visual | library-gray-3440x1440@150 | pass |
| layout | fixed elements inside viewport library-gray-3440x1440@150 | pass |
| layout | no clipped toolbar items library-gray-3440x1440@150 | pass |
| keyboard | controls named + focus ring library-gray-3440x1440@150 | pass |
| visual | convert-gray-3440x1440@150 | pass |
| layout | fixed elements inside viewport convert-gray-3440x1440@150 | pass |
| layout | no clipped toolbar items convert-gray-3440x1440@150 | pass |
| keyboard | controls named + focus ring convert-gray-3440x1440@150 | pass |
| visual | split-gray-3440x1440@150 | pass |
| layout | fixed elements inside viewport split-gray-3440x1440@150 | pass |
| layout | no clipped toolbar items split-gray-3440x1440@150 | pass |
| keyboard | controls named + focus ring split-gray-3440x1440@150 | pass |
| visual | jobs-gray-3440x1440@150 | pass |
| layout | fixed elements inside viewport jobs-gray-3440x1440@150 | pass |
| layout | no clipped toolbar items jobs-gray-3440x1440@150 | pass |
| keyboard | controls named + focus ring jobs-gray-3440x1440@150 | pass |
| visual | browser-gray-3440x1440@150 | pass |
| layout | fixed elements inside viewport browser-gray-3440x1440@150 | pass |
| layout | no clipped toolbar items browser-gray-3440x1440@150 | pass |
| keyboard | controls named + focus ring browser-gray-3440x1440@150 | pass |
| visual | home-gray-3440x1440@150 | pass |
| layout | fixed elements inside viewport home-gray-3440x1440@150 | pass |
| layout | no clipped toolbar items home-gray-3440x1440@150 | pass |
| keyboard | controls named + focus ring home-gray-3440x1440@150 | pass |
| visual | dialog-command-search-gray-3440x1440@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-gray-3440x1440@150 | pass |
| layout | no clipped toolbar items dialog-command-search-gray-3440x1440@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-gray-3440x1440@150 | pass |
| visual | settings-gray-3440x1440@150 | pass |
| layout | fixed elements inside viewport settings-gray-3440x1440@150 | pass |
| layout | no clipped toolbar items settings-gray-3440x1440@150 | pass |
| keyboard | controls named + focus ring settings-gray-3440x1440@150 | pass |
| visual | profile-gray-3440x1440@150 | pass |
| layout | fixed elements inside viewport profile-gray-3440x1440@150 | pass |
| layout | no clipped toolbar items profile-gray-3440x1440@150 | pass |
| keyboard | controls named + focus ring profile-gray-3440x1440@150 | pass |
| visual | player-gray-3440x1440@150 | pass |
| layout | fixed elements inside viewport player-gray-3440x1440@150 | pass |
| layout | no clipped toolbar items player-gray-3440x1440@150 | pass |
| keyboard | controls named + focus ring player-gray-3440x1440@150 | pass |
| visual | video-pink-3440x1440@150 | fail |
| layout | fixed elements inside viewport video-pink-3440x1440@150 | pass |
| layout | no clipped toolbar items video-pink-3440x1440@150 | pass |
| keyboard | controls named + focus ring video-pink-3440x1440@150 | pass |
| visual | music-pink-3440x1440@150 | pass |
| layout | fixed elements inside viewport music-pink-3440x1440@150 | pass |
| layout | no clipped toolbar items music-pink-3440x1440@150 | pass |
| keyboard | controls named + focus ring music-pink-3440x1440@150 | pass |
| visual | combined-pink-3440x1440@150 | pass |
| layout | fixed elements inside viewport combined-pink-3440x1440@150 | pass |
| layout | no clipped toolbar items combined-pink-3440x1440@150 | pass |
| keyboard | controls named + focus ring combined-pink-3440x1440@150 | pass |
| visual | library-pink-3440x1440@150 | pass |
| layout | fixed elements inside viewport library-pink-3440x1440@150 | pass |
| layout | no clipped toolbar items library-pink-3440x1440@150 | pass |
| keyboard | controls named + focus ring library-pink-3440x1440@150 | pass |
| visual | convert-pink-3440x1440@150 | pass |
| layout | fixed elements inside viewport convert-pink-3440x1440@150 | pass |
| layout | no clipped toolbar items convert-pink-3440x1440@150 | pass |
| keyboard | controls named + focus ring convert-pink-3440x1440@150 | pass |
| visual | split-pink-3440x1440@150 | pass |
| layout | fixed elements inside viewport split-pink-3440x1440@150 | pass |
| layout | no clipped toolbar items split-pink-3440x1440@150 | pass |
| keyboard | controls named + focus ring split-pink-3440x1440@150 | pass |
| visual | jobs-pink-3440x1440@150 | pass |
| layout | fixed elements inside viewport jobs-pink-3440x1440@150 | pass |
| layout | no clipped toolbar items jobs-pink-3440x1440@150 | pass |
| keyboard | controls named + focus ring jobs-pink-3440x1440@150 | pass |
| visual | browser-pink-3440x1440@150 | pass |
| layout | fixed elements inside viewport browser-pink-3440x1440@150 | pass |
| layout | no clipped toolbar items browser-pink-3440x1440@150 | pass |
| keyboard | controls named + focus ring browser-pink-3440x1440@150 | pass |
| visual | home-pink-3440x1440@150 | pass |
| layout | fixed elements inside viewport home-pink-3440x1440@150 | pass |
| layout | no clipped toolbar items home-pink-3440x1440@150 | pass |
| keyboard | controls named + focus ring home-pink-3440x1440@150 | pass |
| visual | dialog-command-search-pink-3440x1440@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-pink-3440x1440@150 | pass |
| layout | no clipped toolbar items dialog-command-search-pink-3440x1440@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-pink-3440x1440@150 | pass |
| visual | settings-pink-3440x1440@150 | pass |
| layout | fixed elements inside viewport settings-pink-3440x1440@150 | pass |
| layout | no clipped toolbar items settings-pink-3440x1440@150 | pass |
| keyboard | controls named + focus ring settings-pink-3440x1440@150 | pass |
| visual | profile-pink-3440x1440@150 | pass |
| layout | fixed elements inside viewport profile-pink-3440x1440@150 | pass |
| layout | no clipped toolbar items profile-pink-3440x1440@150 | pass |
| keyboard | controls named + focus ring profile-pink-3440x1440@150 | pass |
| visual | player-pink-3440x1440@150 | pass |
| layout | fixed elements inside viewport player-pink-3440x1440@150 | pass |
| layout | no clipped toolbar items player-pink-3440x1440@150 | pass |
| keyboard | controls named + focus ring player-pink-3440x1440@150 | pass |
| visual | video-hc-3440x1440@150 | fail |
| layout | fixed elements inside viewport video-hc-3440x1440@150 | pass |
| layout | no clipped toolbar items video-hc-3440x1440@150 | pass |
| keyboard | controls named + focus ring video-hc-3440x1440@150 | pass |
| visual | music-hc-3440x1440@150 | pass |
| layout | fixed elements inside viewport music-hc-3440x1440@150 | pass |
| layout | no clipped toolbar items music-hc-3440x1440@150 | pass |
| keyboard | controls named + focus ring music-hc-3440x1440@150 | pass |
| visual | combined-hc-3440x1440@150 | pass |
| layout | fixed elements inside viewport combined-hc-3440x1440@150 | pass |
| layout | no clipped toolbar items combined-hc-3440x1440@150 | pass |
| keyboard | controls named + focus ring combined-hc-3440x1440@150 | pass |
| visual | library-hc-3440x1440@150 | pass |
| layout | fixed elements inside viewport library-hc-3440x1440@150 | pass |
| layout | no clipped toolbar items library-hc-3440x1440@150 | pass |
| keyboard | controls named + focus ring library-hc-3440x1440@150 | pass |
| visual | convert-hc-3440x1440@150 | pass |
| layout | fixed elements inside viewport convert-hc-3440x1440@150 | pass |
| layout | no clipped toolbar items convert-hc-3440x1440@150 | pass |
| keyboard | controls named + focus ring convert-hc-3440x1440@150 | pass |
| visual | split-hc-3440x1440@150 | pass |
| layout | fixed elements inside viewport split-hc-3440x1440@150 | pass |
| layout | no clipped toolbar items split-hc-3440x1440@150 | pass |
| keyboard | controls named + focus ring split-hc-3440x1440@150 | pass |
| visual | jobs-hc-3440x1440@150 | pass |
| layout | fixed elements inside viewport jobs-hc-3440x1440@150 | pass |
| layout | no clipped toolbar items jobs-hc-3440x1440@150 | pass |
| keyboard | controls named + focus ring jobs-hc-3440x1440@150 | pass |
| visual | browser-hc-3440x1440@150 | pass |
| layout | fixed elements inside viewport browser-hc-3440x1440@150 | pass |
| layout | no clipped toolbar items browser-hc-3440x1440@150 | pass |
| keyboard | controls named + focus ring browser-hc-3440x1440@150 | pass |
| visual | home-hc-3440x1440@150 | pass |
| layout | fixed elements inside viewport home-hc-3440x1440@150 | pass |
| layout | no clipped toolbar items home-hc-3440x1440@150 | pass |
| keyboard | controls named + focus ring home-hc-3440x1440@150 | pass |
| visual | dialog-command-search-hc-3440x1440@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-hc-3440x1440@150 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-3440x1440@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-3440x1440@150 | pass |
| visual | settings-hc-3440x1440@150 | pass |
| layout | fixed elements inside viewport settings-hc-3440x1440@150 | pass |
| layout | no clipped toolbar items settings-hc-3440x1440@150 | pass |
| keyboard | controls named + focus ring settings-hc-3440x1440@150 | pass |
| visual | profile-hc-3440x1440@150 | pass |
| layout | fixed elements inside viewport profile-hc-3440x1440@150 | pass |
| layout | no clipped toolbar items profile-hc-3440x1440@150 | pass |
| keyboard | controls named + focus ring profile-hc-3440x1440@150 | pass |
| visual | player-hc-3440x1440@150 | pass |
| layout | fixed elements inside viewport player-hc-3440x1440@150 | pass |
| layout | no clipped toolbar items player-hc-3440x1440@150 | pass |
| keyboard | controls named + focus ring player-hc-3440x1440@150 | pass |
| visual | video-hc-light-3440x1440@150 | fail |
| layout | fixed elements inside viewport video-hc-light-3440x1440@150 | pass |
| layout | no clipped toolbar items video-hc-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring video-hc-light-3440x1440@150 | pass |
| visual | music-hc-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport music-hc-light-3440x1440@150 | pass |
| layout | no clipped toolbar items music-hc-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring music-hc-light-3440x1440@150 | pass |
| visual | combined-hc-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport combined-hc-light-3440x1440@150 | pass |
| layout | no clipped toolbar items combined-hc-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring combined-hc-light-3440x1440@150 | pass |
| visual | library-hc-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport library-hc-light-3440x1440@150 | pass |
| layout | no clipped toolbar items library-hc-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring library-hc-light-3440x1440@150 | pass |
| visual | convert-hc-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport convert-hc-light-3440x1440@150 | pass |
| layout | no clipped toolbar items convert-hc-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring convert-hc-light-3440x1440@150 | pass |
| visual | split-hc-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport split-hc-light-3440x1440@150 | pass |
| layout | no clipped toolbar items split-hc-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring split-hc-light-3440x1440@150 | pass |
| visual | jobs-hc-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport jobs-hc-light-3440x1440@150 | pass |
| layout | no clipped toolbar items jobs-hc-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring jobs-hc-light-3440x1440@150 | pass |
| visual | browser-hc-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport browser-hc-light-3440x1440@150 | pass |
| layout | no clipped toolbar items browser-hc-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring browser-hc-light-3440x1440@150 | pass |
| visual | home-hc-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport home-hc-light-3440x1440@150 | pass |
| layout | no clipped toolbar items home-hc-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring home-hc-light-3440x1440@150 | pass |
| visual | dialog-command-search-hc-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport dialog-command-search-hc-light-3440x1440@150 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-light-3440x1440@150 | pass |
| visual | settings-hc-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport settings-hc-light-3440x1440@150 | pass |
| layout | no clipped toolbar items settings-hc-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring settings-hc-light-3440x1440@150 | pass |
| visual | profile-hc-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport profile-hc-light-3440x1440@150 | pass |
| layout | no clipped toolbar items profile-hc-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring profile-hc-light-3440x1440@150 | pass |
| visual | player-hc-light-3440x1440@150 | pass |
| layout | fixed elements inside viewport player-hc-light-3440x1440@150 | pass |
| layout | no clipped toolbar items player-hc-light-3440x1440@150 | pass |
| keyboard | controls named + focus ring player-hc-light-3440x1440@150 | pass |
| visual | gallery-mirage-3440x1440@150 | pass |
| visual | gallery-studio-3440x1440@150 | pass |
| visual | gallery-hardware-3440x1440@150 | pass |
| visual | gallery-light-3440x1440@150 | pass |
| visual | gallery-gray-3440x1440@150 | pass |
| visual | gallery-pink-3440x1440@150 | pass |
| visual | gallery-hc-3440x1440@150 | pass |
| visual | gallery-hc-light-3440x1440@150 | pass |

# qa:ui report 1.6.8

Date: 2026-11-12
Result: PASS (no critical/high failure)
Checks: 537 | pass 532 | fail 0 | untested 5 | blocking 0
Mode: full (nightly matrix)
Test window mode: background
Focus log: 9 events (suppress 0, steal 0, reveal 6)

## Failures and untested

| Severity | Status | Stage | Check | Detail |
|---|---|---|---|---|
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
| visual | video-studio-1366x768@100 | pass |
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
| visual | video-hardware-1366x768@100 | pass |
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
| visual | video-gray-1366x768@100 | pass |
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
| visual | video-pink-1366x768@100 | pass |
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
| visual | video-hc-light-1366x768@100 | pass |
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
| visual | gallery-mirage-1366x768@100 | pass |
| visual | gallery-studio-1366x768@100 | pass |
| visual | gallery-hardware-1366x768@100 | pass |
| visual | gallery-light-1366x768@100 | pass |
| visual | gallery-gray-1366x768@100 | pass |
| visual | gallery-pink-1366x768@100 | pass |
| visual | gallery-hc-1366x768@100 | pass |
| visual | gallery-hc-light-1366x768@100 | pass |
| harness | login (untested: not present in this build) | untested |
| harness | live (untested: not present in this build) | untested |
| harness | capture (untested: not present in this build) | untested |
| harness | image (untested: not present in this build) | untested |
| harness | documents (untested: not present in this build) | untested |

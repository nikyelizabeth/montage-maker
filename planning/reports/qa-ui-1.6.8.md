# qa:ui report 1.6.8

Date: 2026-11-10
Result: FAIL (release blocked)
Checks: 688 | pass 546 | fail 125 | untested 17 | blocking 94
Mode: full (pr matrix)
Test window mode: background
Focus log: 56 events (suppress 0, steal 0, reveal 37)

## Failures and untested

| Severity | Status | Stage | Check | Detail |
|---|---|---|---|---|
| high | fail | visual | library-mirage-1366x768@100 | 5.06% of pixels differ (limit 2%) (region x403-943 y165-590) |
| high | fail | a11y | axe library-mirage-1366x768@100 | label-content-name-mismatch(serious,1) .library-switcher |
| high | fail | visual | home-mirage-1366x768@100 | 9.76% of pixels differ (limit 2%) (region x0-1350 y38-191) |
| high | fail | visual | library-light-1366x768@100 | 4.10% of pixels differ (limit 2%) (region x403-943 y165-590) |
| high | fail | a11y | axe library-light-1366x768@100 | label-content-name-mismatch(serious,1) .library-switcher |
| high | fail | visual | home-light-1366x768@100 | 10.43% of pixels differ (limit 2%) (region x0-1350 y38-221) |
| high | fail | visual | library-hc-1366x768@100 | 5.16% of pixels differ (limit 2%) (region x403-943 y165-590) |
| high | fail | a11y | axe library-hc-1366x768@100 | label-content-name-mismatch(serious,1) .library-switcher |
| high | fail | visual | video-mirage-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | music-mirage-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | combined-mirage-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | library-mirage-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | convert-mirage-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | split-mirage-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | jobs-mirage-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | browser-mirage-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | home-mirage-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | dialog-command-search-mirage-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | settings-mirage-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | profile-mirage-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | video-light-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | music-light-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | combined-light-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | library-light-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | convert-light-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | split-light-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | jobs-light-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | browser-light-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | home-light-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | dialog-command-search-light-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | settings-light-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | profile-light-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | video-hc-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | music-hc-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | combined-hc-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | library-hc-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | convert-hc-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | split-hc-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | jobs-hc-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | browser-hc-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | home-hc-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | dialog-command-search-hc-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | settings-hc-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | profile-hc-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | gallery-mirage-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | gallery-light-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | gallery-hc-1366x768@150 | screenshot size differs from baseline |
| high | fail | visual | library-mirage-1920x1080@100 | 2.56% of pixels differ (limit 2%) (region x680-1220 y321-746) |
| high | fail | a11y | axe library-mirage-1920x1080@100 | label-content-name-mismatch(serious,1) .library-switcher |
| high | fail | visual | home-mirage-1920x1080@100 | 8.00% of pixels differ (limit 2%) (region x0-1919 y38-247) |
| high | fail | visual | library-light-1920x1080@100 | 2.07% of pixels differ (limit 2%) (region x680-1220 y321-746) |
| high | fail | a11y | axe library-light-1920x1080@100 | label-content-name-mismatch(serious,1) .library-switcher |
| high | fail | visual | home-light-1920x1080@100 | 8.40% of pixels differ (limit 2%) (region x0-1919 y38-286) |
| high | fail | visual | library-hc-1920x1080@100 | 2.61% of pixels differ (limit 2%) (region x680-1220 y321-746) |
| high | fail | a11y | axe library-hc-1920x1080@100 | label-content-name-mismatch(serious,1) .library-switcher |
| high | fail | visual | video-mirage-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | music-mirage-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | combined-mirage-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | library-mirage-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | convert-mirage-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | split-mirage-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | jobs-mirage-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | browser-mirage-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | home-mirage-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | dialog-command-search-mirage-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | settings-mirage-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | profile-mirage-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | video-light-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | music-light-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | combined-light-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | library-light-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | convert-light-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | split-light-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | jobs-light-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | browser-light-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | home-light-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | dialog-command-search-light-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | settings-light-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | profile-light-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | video-hc-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | music-hc-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | combined-hc-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | library-hc-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | convert-hc-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | split-hc-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | jobs-hc-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | browser-hc-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | home-hc-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | dialog-command-search-hc-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | settings-hc-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | profile-hc-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | gallery-mirage-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | gallery-light-1920x1080@150 | screenshot size differs from baseline |
| high | fail | visual | gallery-hc-1920x1080@150 | screenshot size differs from baseline |
| medium | fail | visual | video-mirage-1366x768@100 | 1.37% of pixels differ (limit 0.2%) (region x26-1291 y35-397) |
| medium | fail | visual | music-mirage-1366x768@100 | 1.24% of pixels differ (limit 0.2%) (region x11-1306 y34-742) |
| medium | fail | visual | combined-mirage-1366x768@100 | 1.37% of pixels differ (limit 0.2%) (region x227-1291 y35-65) |
| medium | fail | visual | split-mirage-1366x768@100 | 0.46% of pixels differ (limit 0.2%) (region x99-817 y37-63) |
| medium | fail | visual | dialog-command-search-mirage-1366x768@100 | 0.28% of pixels differ (limit 0.2%) (region x432-876 y38-513) |
| medium | untested | visual | player-mirage-1366x768@100 | surface "player" not reachable in this window/size |
| medium | fail | visual | video-light-1366x768@100 | 1.36% of pixels differ (limit 0.2%) (region x185-1291 y35-65) |
| medium | fail | visual | music-light-1366x768@100 | 0.86% of pixels differ (limit 0.2%) (region x595-1306 y34-66) |
| medium | fail | visual | combined-light-1366x768@100 | 1.36% of pixels differ (limit 0.2%) (region x227-1291 y35-65) |
| medium | fail | visual | split-light-1366x768@100 | 0.47% of pixels differ (limit 0.2%) (region x99-818 y37-63) |
| medium | fail | visual | dialog-command-search-light-1366x768@100 | 0.27% of pixels differ (limit 0.2%) (region x432-876 y38-513) |
| medium | untested | visual | player-light-1366x768@100 | surface "player" not reachable in this window/size |
| medium | fail | visual | video-hc-1366x768@100 | 1.39% of pixels differ (limit 0.2%) (region x185-1290 y35-65) |
| medium | fail | visual | music-hc-1366x768@100 | 1.33% of pixels differ (limit 0.2%) (region x11-1306 y34-742) |
| medium | fail | visual | combined-hc-1366x768@100 | 1.38% of pixels differ (limit 0.2%) (region x227-1290 y35-65) |
| medium | fail | visual | split-hc-1366x768@100 | 0.49% of pixels differ (limit 0.2%) (region x99-818 y37-63) |
| medium | fail | visual | home-hc-1366x768@100 | 0.28% of pixels differ (limit 0.2%) (region x587-876 y38-71) |
| medium | fail | visual | dialog-command-search-hc-1366x768@100 | 0.30% of pixels differ (limit 0.2%) (region x432-876 y38-513) |
| medium | untested | visual | player-hc-1366x768@100 | surface "player" not reachable in this window/size |
| medium | untested | harness | login (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | live (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | capture (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | image (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | documents (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | visual | player-mirage-1366x768@150 | surface "player" not reachable in this window/size |
| medium | untested | visual | player-light-1366x768@150 | surface "player" not reachable in this window/size |
| medium | untested | visual | player-hc-1366x768@150 | surface "player" not reachable in this window/size |
| medium | fail | visual | video-mirage-1920x1080@100 | 0.63% of pixels differ (limit 0.2%) (region x26-1845 y35-447) |
| medium | fail | visual | music-mirage-1920x1080@100 | 0.63% of pixels differ (limit 0.2%) (region x11-1860 y34-1054) |
| medium | fail | visual | combined-mirage-1920x1080@100 | 0.51% of pixels differ (limit 0.2%) (region x664-1845 y35-65) |
| medium | fail | visual | split-mirage-1920x1080@100 | 0.23% of pixels differ (limit 0.2%) (region x99-1094 y37-63) |
| medium | fail | visual | dialog-command-search-mirage-1920x1080@100 | 0.21% of pixels differ (limit 0.2%) (region x587-1398 y38-550) |
| medium | untested | visual | player-mirage-1920x1080@100 | surface "player" not reachable in this window/size |
| medium | fail | visual | video-light-1920x1080@100 | 0.62% of pixels differ (limit 0.2%) (region x32-1845 y35-447) |
| medium | fail | visual | music-light-1920x1080@100 | 0.63% of pixels differ (limit 0.2%) (region x11-1860 y34-1054) |
| medium | fail | visual | combined-light-1920x1080@100 | 0.50% of pixels differ (limit 0.2%) (region x664-1845 y35-65) |
| medium | fail | visual | split-light-1920x1080@100 | 0.24% of pixels differ (limit 0.2%) (region x99-1095 y37-63) |
| medium | untested | visual | player-light-1920x1080@100 | surface "player" not reachable in this window/size |
| medium | fail | visual | video-hc-1920x1080@100 | 0.63% of pixels differ (limit 0.2%) (region x32-1844 y35-447) |
| medium | fail | visual | music-hc-1920x1080@100 | 0.67% of pixels differ (limit 0.2%) (region x11-1860 y34-1054) |
| medium | fail | visual | combined-hc-1920x1080@100 | 0.52% of pixels differ (limit 0.2%) (region x664-1844 y35-65) |
| medium | fail | visual | split-hc-1920x1080@100 | 0.25% of pixels differ (limit 0.2%) (region x99-1095 y37-63) |
| medium | fail | visual | home-hc-1920x1080@100 | 0.22% of pixels differ (limit 0.2%) (region x587-1398 y38-71) |
| medium | fail | visual | dialog-command-search-hc-1920x1080@100 | 0.22% of pixels differ (limit 0.2%) (region x587-1398 y38-550) |
| medium | untested | visual | player-hc-1920x1080@100 | surface "player" not reachable in this window/size |
| medium | untested | visual | player-mirage-1920x1080@150 | surface "player" not reachable in this window/size |
| medium | untested | visual | player-light-1920x1080@150 | surface "player" not reachable in this window/size |
| medium | untested | visual | player-hc-1920x1080@150 | surface "player" not reachable in this window/size |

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
| a11y | axe library-mirage-1366x768@100 | fail |
| layout | fixed elements inside viewport library-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items library-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring library-mirage-1366x768@100 | pass |
| visual | convert-mirage-1366x768@100 | pass |
| a11y | axe convert-mirage-1366x768@100 | pass |
| layout | fixed elements inside viewport convert-mirage-1366x768@100 | pass |
| layout | no clipped toolbar items convert-mirage-1366x768@100 | pass |
| keyboard | controls named + focus ring convert-mirage-1366x768@100 | pass |
| visual | split-mirage-1366x768@100 | fail |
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
| visual | player-mirage-1366x768@100 | untested |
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
| a11y | axe library-light-1366x768@100 | fail |
| layout | fixed elements inside viewport library-light-1366x768@100 | pass |
| layout | no clipped toolbar items library-light-1366x768@100 | pass |
| keyboard | controls named + focus ring library-light-1366x768@100 | pass |
| visual | convert-light-1366x768@100 | pass |
| a11y | axe convert-light-1366x768@100 | pass |
| layout | fixed elements inside viewport convert-light-1366x768@100 | pass |
| layout | no clipped toolbar items convert-light-1366x768@100 | pass |
| keyboard | controls named + focus ring convert-light-1366x768@100 | pass |
| visual | split-light-1366x768@100 | fail |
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
| visual | player-light-1366x768@100 | untested |
| visual | video-hc-1366x768@100 | fail |
| a11y | axe video-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport video-hc-1366x768@100 | pass |
| layout | no clipped toolbar items video-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring video-hc-1366x768@100 | pass |
| visual | music-hc-1366x768@100 | fail |
| a11y | axe music-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport music-hc-1366x768@100 | pass |
| layout | no clipped toolbar items music-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring music-hc-1366x768@100 | pass |
| visual | combined-hc-1366x768@100 | fail |
| a11y | axe combined-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport combined-hc-1366x768@100 | pass |
| layout | no clipped toolbar items combined-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring combined-hc-1366x768@100 | pass |
| visual | library-hc-1366x768@100 | fail |
| a11y | axe library-hc-1366x768@100 | fail |
| layout | fixed elements inside viewport library-hc-1366x768@100 | pass |
| layout | no clipped toolbar items library-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring library-hc-1366x768@100 | pass |
| visual | convert-hc-1366x768@100 | pass |
| a11y | axe convert-hc-1366x768@100 | pass |
| layout | fixed elements inside viewport convert-hc-1366x768@100 | pass |
| layout | no clipped toolbar items convert-hc-1366x768@100 | pass |
| keyboard | controls named + focus ring convert-hc-1366x768@100 | pass |
| visual | split-hc-1366x768@100 | fail |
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
| visual | player-hc-1366x768@100 | untested |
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
| taskbar | taskbar work area: window inside the display work area | pass |
| taskbar | taskbar work area: menus, popovers and toasts inside the visible window | pass |
| layout | uiScale 150 at 1366x768: layout checks | pass |
| visual | video-mirage-1366x768@150 | fail |
| layout | fixed elements inside viewport video-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items video-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring video-mirage-1366x768@150 | pass |
| visual | music-mirage-1366x768@150 | fail |
| layout | fixed elements inside viewport music-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items music-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring music-mirage-1366x768@150 | pass |
| visual | combined-mirage-1366x768@150 | fail |
| layout | fixed elements inside viewport combined-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items combined-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring combined-mirage-1366x768@150 | pass |
| visual | library-mirage-1366x768@150 | fail |
| layout | fixed elements inside viewport library-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items library-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring library-mirage-1366x768@150 | pass |
| visual | convert-mirage-1366x768@150 | fail |
| layout | fixed elements inside viewport convert-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items convert-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring convert-mirage-1366x768@150 | pass |
| visual | split-mirage-1366x768@150 | fail |
| layout | fixed elements inside viewport split-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items split-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring split-mirage-1366x768@150 | pass |
| visual | jobs-mirage-1366x768@150 | fail |
| layout | fixed elements inside viewport jobs-mirage-1366x768@150 | pass |
| layout | no clipped toolbar items jobs-mirage-1366x768@150 | pass |
| keyboard | controls named + focus ring jobs-mirage-1366x768@150 | pass |
| visual | browser-mirage-1366x768@150 | fail |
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
| visual | player-mirage-1366x768@150 | untested |
| visual | video-light-1366x768@150 | fail |
| layout | fixed elements inside viewport video-light-1366x768@150 | pass |
| layout | no clipped toolbar items video-light-1366x768@150 | pass |
| keyboard | controls named + focus ring video-light-1366x768@150 | pass |
| visual | music-light-1366x768@150 | fail |
| layout | fixed elements inside viewport music-light-1366x768@150 | pass |
| layout | no clipped toolbar items music-light-1366x768@150 | pass |
| keyboard | controls named + focus ring music-light-1366x768@150 | pass |
| visual | combined-light-1366x768@150 | fail |
| layout | fixed elements inside viewport combined-light-1366x768@150 | pass |
| layout | no clipped toolbar items combined-light-1366x768@150 | pass |
| keyboard | controls named + focus ring combined-light-1366x768@150 | pass |
| visual | library-light-1366x768@150 | fail |
| layout | fixed elements inside viewport library-light-1366x768@150 | pass |
| layout | no clipped toolbar items library-light-1366x768@150 | pass |
| keyboard | controls named + focus ring library-light-1366x768@150 | pass |
| visual | convert-light-1366x768@150 | fail |
| layout | fixed elements inside viewport convert-light-1366x768@150 | pass |
| layout | no clipped toolbar items convert-light-1366x768@150 | pass |
| keyboard | controls named + focus ring convert-light-1366x768@150 | pass |
| visual | split-light-1366x768@150 | fail |
| layout | fixed elements inside viewport split-light-1366x768@150 | pass |
| layout | no clipped toolbar items split-light-1366x768@150 | pass |
| keyboard | controls named + focus ring split-light-1366x768@150 | pass |
| visual | jobs-light-1366x768@150 | fail |
| layout | fixed elements inside viewport jobs-light-1366x768@150 | pass |
| layout | no clipped toolbar items jobs-light-1366x768@150 | pass |
| keyboard | controls named + focus ring jobs-light-1366x768@150 | pass |
| visual | browser-light-1366x768@150 | fail |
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
| visual | player-light-1366x768@150 | untested |
| visual | video-hc-1366x768@150 | fail |
| layout | fixed elements inside viewport video-hc-1366x768@150 | pass |
| layout | no clipped toolbar items video-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring video-hc-1366x768@150 | pass |
| visual | music-hc-1366x768@150 | fail |
| layout | fixed elements inside viewport music-hc-1366x768@150 | pass |
| layout | no clipped toolbar items music-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring music-hc-1366x768@150 | pass |
| visual | combined-hc-1366x768@150 | fail |
| layout | fixed elements inside viewport combined-hc-1366x768@150 | pass |
| layout | no clipped toolbar items combined-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring combined-hc-1366x768@150 | pass |
| visual | library-hc-1366x768@150 | fail |
| layout | fixed elements inside viewport library-hc-1366x768@150 | pass |
| layout | no clipped toolbar items library-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring library-hc-1366x768@150 | pass |
| visual | convert-hc-1366x768@150 | fail |
| layout | fixed elements inside viewport convert-hc-1366x768@150 | pass |
| layout | no clipped toolbar items convert-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring convert-hc-1366x768@150 | pass |
| visual | split-hc-1366x768@150 | fail |
| layout | fixed elements inside viewport split-hc-1366x768@150 | pass |
| layout | no clipped toolbar items split-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring split-hc-1366x768@150 | pass |
| visual | jobs-hc-1366x768@150 | fail |
| layout | fixed elements inside viewport jobs-hc-1366x768@150 | pass |
| layout | no clipped toolbar items jobs-hc-1366x768@150 | pass |
| keyboard | controls named + focus ring jobs-hc-1366x768@150 | pass |
| visual | browser-hc-1366x768@150 | fail |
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
| visual | player-hc-1366x768@150 | untested |
| visual | gallery-mirage-1366x768@150 | fail |
| visual | gallery-light-1366x768@150 | fail |
| visual | gallery-hc-1366x768@150 | fail |
| visual | video-mirage-1920x1080@100 | fail |
| a11y | axe video-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport video-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items video-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring video-mirage-1920x1080@100 | pass |
| visual | music-mirage-1920x1080@100 | fail |
| a11y | axe music-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport music-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items music-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring music-mirage-1920x1080@100 | pass |
| visual | combined-mirage-1920x1080@100 | fail |
| a11y | axe combined-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport combined-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items combined-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring combined-mirage-1920x1080@100 | pass |
| visual | library-mirage-1920x1080@100 | fail |
| a11y | axe library-mirage-1920x1080@100 | fail |
| layout | fixed elements inside viewport library-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items library-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring library-mirage-1920x1080@100 | pass |
| visual | convert-mirage-1920x1080@100 | pass |
| a11y | axe convert-mirage-1920x1080@100 | pass |
| layout | fixed elements inside viewport convert-mirage-1920x1080@100 | pass |
| layout | no clipped toolbar items convert-mirage-1920x1080@100 | pass |
| keyboard | controls named + focus ring convert-mirage-1920x1080@100 | pass |
| visual | split-mirage-1920x1080@100 | fail |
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
| visual | dialog-command-search-mirage-1920x1080@100 | fail |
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
| visual | player-mirage-1920x1080@100 | untested |
| visual | video-light-1920x1080@100 | fail |
| a11y | axe video-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport video-light-1920x1080@100 | pass |
| layout | no clipped toolbar items video-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring video-light-1920x1080@100 | pass |
| visual | music-light-1920x1080@100 | fail |
| a11y | axe music-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport music-light-1920x1080@100 | pass |
| layout | no clipped toolbar items music-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring music-light-1920x1080@100 | pass |
| visual | combined-light-1920x1080@100 | fail |
| a11y | axe combined-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport combined-light-1920x1080@100 | pass |
| layout | no clipped toolbar items combined-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring combined-light-1920x1080@100 | pass |
| visual | library-light-1920x1080@100 | fail |
| a11y | axe library-light-1920x1080@100 | fail |
| layout | fixed elements inside viewport library-light-1920x1080@100 | pass |
| layout | no clipped toolbar items library-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring library-light-1920x1080@100 | pass |
| visual | convert-light-1920x1080@100 | pass |
| a11y | axe convert-light-1920x1080@100 | pass |
| layout | fixed elements inside viewport convert-light-1920x1080@100 | pass |
| layout | no clipped toolbar items convert-light-1920x1080@100 | pass |
| keyboard | controls named + focus ring convert-light-1920x1080@100 | pass |
| visual | split-light-1920x1080@100 | fail |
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
| visual | player-light-1920x1080@100 | untested |
| visual | video-hc-1920x1080@100 | fail |
| a11y | axe video-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport video-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items video-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring video-hc-1920x1080@100 | pass |
| visual | music-hc-1920x1080@100 | fail |
| a11y | axe music-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport music-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items music-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring music-hc-1920x1080@100 | pass |
| visual | combined-hc-1920x1080@100 | fail |
| a11y | axe combined-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport combined-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items combined-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring combined-hc-1920x1080@100 | pass |
| visual | library-hc-1920x1080@100 | fail |
| a11y | axe library-hc-1920x1080@100 | fail |
| layout | fixed elements inside viewport library-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items library-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring library-hc-1920x1080@100 | pass |
| visual | convert-hc-1920x1080@100 | pass |
| a11y | axe convert-hc-1920x1080@100 | pass |
| layout | fixed elements inside viewport convert-hc-1920x1080@100 | pass |
| layout | no clipped toolbar items convert-hc-1920x1080@100 | pass |
| keyboard | controls named + focus ring convert-hc-1920x1080@100 | pass |
| visual | split-hc-1920x1080@100 | fail |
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
| visual | dialog-command-search-hc-1920x1080@100 | fail |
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
| visual | player-hc-1920x1080@100 | untested |
| visual | gallery-mirage-1920x1080@100 | pass |
| visual | gallery-light-1920x1080@100 | pass |
| visual | gallery-hc-1920x1080@100 | pass |
| visual | video-mirage-1920x1080@150 | fail |
| layout | fixed elements inside viewport video-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items video-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring video-mirage-1920x1080@150 | pass |
| visual | music-mirage-1920x1080@150 | fail |
| layout | fixed elements inside viewport music-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items music-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring music-mirage-1920x1080@150 | pass |
| visual | combined-mirage-1920x1080@150 | fail |
| layout | fixed elements inside viewport combined-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items combined-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring combined-mirage-1920x1080@150 | pass |
| visual | library-mirage-1920x1080@150 | fail |
| layout | fixed elements inside viewport library-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items library-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring library-mirage-1920x1080@150 | pass |
| visual | convert-mirage-1920x1080@150 | fail |
| layout | fixed elements inside viewport convert-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items convert-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring convert-mirage-1920x1080@150 | pass |
| visual | split-mirage-1920x1080@150 | fail |
| layout | fixed elements inside viewport split-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items split-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring split-mirage-1920x1080@150 | pass |
| visual | jobs-mirage-1920x1080@150 | fail |
| layout | fixed elements inside viewport jobs-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items jobs-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring jobs-mirage-1920x1080@150 | pass |
| visual | browser-mirage-1920x1080@150 | fail |
| layout | fixed elements inside viewport browser-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items browser-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring browser-mirage-1920x1080@150 | pass |
| visual | home-mirage-1920x1080@150 | fail |
| layout | fixed elements inside viewport home-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items home-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring home-mirage-1920x1080@150 | pass |
| visual | dialog-command-search-mirage-1920x1080@150 | fail |
| layout | fixed elements inside viewport dialog-command-search-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items dialog-command-search-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-mirage-1920x1080@150 | pass |
| visual | settings-mirage-1920x1080@150 | fail |
| layout | fixed elements inside viewport settings-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items settings-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring settings-mirage-1920x1080@150 | pass |
| visual | profile-mirage-1920x1080@150 | fail |
| layout | fixed elements inside viewport profile-mirage-1920x1080@150 | pass |
| layout | no clipped toolbar items profile-mirage-1920x1080@150 | pass |
| keyboard | controls named + focus ring profile-mirage-1920x1080@150 | pass |
| visual | player-mirage-1920x1080@150 | untested |
| visual | video-light-1920x1080@150 | fail |
| layout | fixed elements inside viewport video-light-1920x1080@150 | pass |
| layout | no clipped toolbar items video-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring video-light-1920x1080@150 | pass |
| visual | music-light-1920x1080@150 | fail |
| layout | fixed elements inside viewport music-light-1920x1080@150 | pass |
| layout | no clipped toolbar items music-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring music-light-1920x1080@150 | pass |
| visual | combined-light-1920x1080@150 | fail |
| layout | fixed elements inside viewport combined-light-1920x1080@150 | pass |
| layout | no clipped toolbar items combined-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring combined-light-1920x1080@150 | pass |
| visual | library-light-1920x1080@150 | fail |
| layout | fixed elements inside viewport library-light-1920x1080@150 | pass |
| layout | no clipped toolbar items library-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring library-light-1920x1080@150 | pass |
| visual | convert-light-1920x1080@150 | fail |
| layout | fixed elements inside viewport convert-light-1920x1080@150 | pass |
| layout | no clipped toolbar items convert-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring convert-light-1920x1080@150 | pass |
| visual | split-light-1920x1080@150 | fail |
| layout | fixed elements inside viewport split-light-1920x1080@150 | pass |
| layout | no clipped toolbar items split-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring split-light-1920x1080@150 | pass |
| visual | jobs-light-1920x1080@150 | fail |
| layout | fixed elements inside viewport jobs-light-1920x1080@150 | pass |
| layout | no clipped toolbar items jobs-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring jobs-light-1920x1080@150 | pass |
| visual | browser-light-1920x1080@150 | fail |
| layout | fixed elements inside viewport browser-light-1920x1080@150 | pass |
| layout | no clipped toolbar items browser-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring browser-light-1920x1080@150 | pass |
| visual | home-light-1920x1080@150 | fail |
| layout | fixed elements inside viewport home-light-1920x1080@150 | pass |
| layout | no clipped toolbar items home-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring home-light-1920x1080@150 | pass |
| visual | dialog-command-search-light-1920x1080@150 | fail |
| layout | fixed elements inside viewport dialog-command-search-light-1920x1080@150 | pass |
| layout | no clipped toolbar items dialog-command-search-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-light-1920x1080@150 | pass |
| visual | settings-light-1920x1080@150 | fail |
| layout | fixed elements inside viewport settings-light-1920x1080@150 | pass |
| layout | no clipped toolbar items settings-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring settings-light-1920x1080@150 | pass |
| visual | profile-light-1920x1080@150 | fail |
| layout | fixed elements inside viewport profile-light-1920x1080@150 | pass |
| layout | no clipped toolbar items profile-light-1920x1080@150 | pass |
| keyboard | controls named + focus ring profile-light-1920x1080@150 | pass |
| visual | player-light-1920x1080@150 | untested |
| visual | video-hc-1920x1080@150 | fail |
| layout | fixed elements inside viewport video-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items video-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring video-hc-1920x1080@150 | pass |
| visual | music-hc-1920x1080@150 | fail |
| layout | fixed elements inside viewport music-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items music-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring music-hc-1920x1080@150 | pass |
| visual | combined-hc-1920x1080@150 | fail |
| layout | fixed elements inside viewport combined-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items combined-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring combined-hc-1920x1080@150 | pass |
| visual | library-hc-1920x1080@150 | fail |
| layout | fixed elements inside viewport library-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items library-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring library-hc-1920x1080@150 | pass |
| visual | convert-hc-1920x1080@150 | fail |
| layout | fixed elements inside viewport convert-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items convert-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring convert-hc-1920x1080@150 | pass |
| visual | split-hc-1920x1080@150 | fail |
| layout | fixed elements inside viewport split-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items split-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring split-hc-1920x1080@150 | pass |
| visual | jobs-hc-1920x1080@150 | fail |
| layout | fixed elements inside viewport jobs-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items jobs-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring jobs-hc-1920x1080@150 | pass |
| visual | browser-hc-1920x1080@150 | fail |
| layout | fixed elements inside viewport browser-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items browser-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring browser-hc-1920x1080@150 | pass |
| visual | home-hc-1920x1080@150 | fail |
| layout | fixed elements inside viewport home-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items home-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring home-hc-1920x1080@150 | pass |
| visual | dialog-command-search-hc-1920x1080@150 | fail |
| layout | fixed elements inside viewport dialog-command-search-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items dialog-command-search-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring dialog-command-search-hc-1920x1080@150 | pass |
| visual | settings-hc-1920x1080@150 | fail |
| layout | fixed elements inside viewport settings-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items settings-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring settings-hc-1920x1080@150 | pass |
| visual | profile-hc-1920x1080@150 | fail |
| layout | fixed elements inside viewport profile-hc-1920x1080@150 | pass |
| layout | no clipped toolbar items profile-hc-1920x1080@150 | pass |
| keyboard | controls named + focus ring profile-hc-1920x1080@150 | pass |
| visual | player-hc-1920x1080@150 | untested |
| visual | gallery-mirage-1920x1080@150 | fail |
| visual | gallery-light-1920x1080@150 | fail |
| visual | gallery-hc-1920x1080@150 | fail |

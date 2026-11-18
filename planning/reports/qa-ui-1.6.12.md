# qa:ui report 1.6.12

Date: 2026-11-18
Result: FAIL (release blocked)
Checks: 731 | pass 712 | fail 14 | untested 5 | blocking 1
Mode: full (pr matrix)
Test window mode: desktop
Focus log: 90 events (suppress 0, steal 3, reveal 37, moved to desktop 19)

Evidence: `npm run qa:ui` exit 1, elapsed ~623 s (QA-1.6.13 / Agent: cursor). A later accidental `--static` re-check overwrote an earlier copy of this file; counts and failures below are restored from that full-run console output (verbatim FAIL/UNTESTED lines).

## Failures and untested

| Severity | Status | Stage | Check | Detail |
|---|---|---|---|---|
| high | fail | lint | design-tokens: raw colours / font sizes within allowlist | src/renderer/src/components/music/mixer.css 1 raw colour (allowed 0); src/renderer/src/components/music/mixer.css 1 raw fontSize (allowed 0) |
| medium | fail | visual | music-mirage-1366x768@100 | 0.88% of pixels differ (limit 0.2%) (region x217-687 y77-138) |
| medium | fail | visual | music-light-1366x768@100 | 0.45% of pixels differ (limit 0.2%) (region x217-687 y77-138) |
| medium | fail | visual | music-hc-1366x768@100 | 0.91% of pixels differ (limit 0.2%) (region x217-687 y77-138) |
| medium | fail | visual | gallery-mirage-1366x768@100 | 0.20% of pixels differ (limit 0.2%) (region x16-1362 y129-647) |
| medium | fail | visual | gallery-hc-1366x768@100 | 0.21% of pixels differ (limit 0.2%) (region x16-1362 y129-647) |
| medium | untested | harness | login (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | live (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | capture (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | image (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | untested | harness | documents (untested: not present in this build) | no command, window or feature flag exists for it yet |
| medium | fail | visual | music-mirage-1366x768@150 | 0.83% of pixels differ (limit 0.2%) (region x325-1029 y115-206) |
| medium | fail | visual | music-light-1366x768@150 | 0.38% of pixels differ (limit 0.2%) (region x325-1029 y115-206) |
| medium | fail | visual | music-hc-1366x768@150 | 0.85% of pixels differ (limit 0.2%) (region x325-1029 y115-206) |
| medium | fail | visual | music-mirage-1920x1080@100 | 0.45% of pixels differ (limit 0.2%) (region x217-687 y77-138) |
| medium | fail | visual | music-light-1920x1080@100 | 0.23% of pixels differ (limit 0.2%) (region x217-687 y77-138) |
| medium | fail | visual | music-hc-1920x1080@100 | 0.46% of pixels differ (limit 0.2%) (region x217-687 y77-138) |
| medium | fail | visual | music-mirage-1920x1080@150 | 0.42% of pixels differ (limit 0.2%) (region x325-1029 y115-206) |
| medium | fail | visual | music-hc-1920x1080@150 | 0.43% of pixels differ (limit 0.2%) (region x325-1029 y115-206) |

## Blocking root cause (high)
`mixer.css` lines ~91 and ~94:
- `font-size: 9px` (raw fontSize)
- `background: var(--surface-3, var(--panel-3, #232633))` (raw colour fallback `#232633`)

## Note
Browser real-OS-clicks ENVIRONMENT-BLOCKED high from prior QA runs did not appear in this pr result set (blocking count = 1 = design-tokens only).

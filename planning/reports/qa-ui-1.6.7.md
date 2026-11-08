# qa:ui report 1.6.7

Date: 2026-11-08
Result: FAIL (release blocked)
Checks: 5 | pass 3 | fail 2 | untested 0 | blocking 2
Mode: full (pr matrix)

## Failures and untested

| Severity | Status | Stage | Check | Detail |
|---|---|---|---|---|
| high | fail | lint | design-tokens: raw colours / font sizes within allowlist | src/renderer/src/components/BrandMark.tsx 2 raw colour (allowed 0); src/renderer/src/styles.css 3 raw colour (allowed 0); src/renderer/src/styles.css 17 raw fontSize (allowed 0) |
| high | fail | harness | harness run | harness did not finish within 90 min (stalled or too slow; 169 screenshots written in 5401 s); processes killed. Raise with --harness-timeout=<minutes> only if the run was progressing. |

## All checks

| Stage | Check | Status |
|---|---|---|
| lint | design-tokens: raw colours / font sizes within allowlist | fail |
| lint | one-off controls: raw button/select/input outside ui/ within allowlist (use the shared library) | pass |
| functional | feature reachability vs inventory + shortcut map unchanged (test/uiReachability.test.ts) | pass |
| functional | video-job click count: at least 25% fewer clicks than 1.6.6 (stored ux-click-count results) | pass |
| harness | harness run | fail |

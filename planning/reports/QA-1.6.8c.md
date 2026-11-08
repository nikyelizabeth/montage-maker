# QA-1.6.8c clean baselines gate
Agent: claude
Result: partial (1 high + 14 medium visual failures on a clean-baseline pr matrix; follow-up 3446e queued)

## Checkpoints
1. `node planning/app/restore-baselines.mjs` -> `restore-baselines: 92 changed, 92 restored to HEAD, 0 untracked moved, 0 mismatches, 0 still differ` (clean).
2. `git log --stat c71c7cb9~1..HEAD -- test/ui/baselines`: only c71c7cb9 touched baselines, and only the 12 profile-*/settings-* @150 rows (hc/light/mirage x 1366x768/1920x1080). No other baseline committed. No finding.
3. `npm run build` ok. `npm run qa:ui` (pr matrix, no --update-baselines) finished, exit 1.
4. Report planning/reports/qa-ui-1.6.7.md: `Result: FAIL (release blocked)`, Checks 730 | pass 710 | fail 15 | untested 5 | blocking 1.

## Failing rows (all stage `visual`)
| Sev | Check | Detail |
|---|---|---|
| high | profile-light-1366x768@100 | 2.62% differ (limit 2%) region x463-1075 y117-761 |
| medium | settings-mirage-1366x768@100 | 0.20% (limit 0.2%) |
| medium | profile-mirage-1366x768@100 | 1.21% |
| medium | settings-light-1366x768@100 | 0.20% |
| medium | settings-hc-1366x768@100 | 0.30% |
| medium | profile-hc-1366x768@100 | 1.29% |
| medium | profile-mirage-1920x1080@100 | 0.61% |
| medium | profile-light-1920x1080@100 | 1.33% |
| medium | profile-hc-1920x1080@100 | 0.65% |
| medium | profile-mirage-1920x1080@150 | 1.19% |
| medium | player-mirage-1920x1080@150 | 1.00% |
| medium | convert-light-1920x1080@150 | 1.77% |
| medium | profile-light-1920x1080@150 | 1.66% |
| medium | convert-hc-1920x1080@150 | 1.25% |
| medium | profile-hc-1920x1080@150 | 1.15% |

Untested (expected 5 medium): login, live, capture, image, documents (not present in this build).
`launch 1920x1080@150` did NOT fail this time (no longer in the list).

## Analysis
Failures concentrate on the Profile page (region x463-1075, the profile dialog area), which was converted to the shared Dialog in 15b2c7c9; 3446b refreshed only the @150 rows, so @100 rows are stale, and the @150 profile rows still differ (1.15-1.66%) so something there is also non-deterministic or changed since. Settings @100 are at/over limit by 0.00-0.10%. convert@150 and player@150 are separate small regions (x2227-2750 y842-1383 / x2108-2587 y174-1383), likely a bottom-right toast/status element.

## Codex decision
I did not refresh baselines: a refresh needs a manager-signed UI change (CURRENT-RULES "Baseline updates"), and the cause (real regression vs dynamic content) is not established. Release stays blocked by the high row.

## Not done / follow-up
`planning/queue/3446e-QA-1.6.8d-profile-visual-diffs.md`: diff the profile @100/@150, settings @100, convert/player @150 images, decide real regression vs stale/dynamic, fix or request signed baseline refresh, then re-run the pr matrix.

# QA-1.6.12
Agent: Claude
Result: done (private drafts only; browser real OS clicks ENVIRONMENT-BLOCKED, must pass before any public release)
Commit under test: c095907f1 on develop (package.json 1.6.12)

## What / why
Final QA re-run after FIX-QA-1.6.12, REVIEW-1.6.12b/full fixes and FIX-QA-1.6.12-nightly-baselines (50c8ccd5d), per manager note 2026-11-17 09:00.

## Gate results (this session)
| Gate | Result |
|---|---|
| `npm run typecheck` | clean (no output) |
| `npm run health:check` | OK: 10 cycles (baseline 10), 2 boundary violations (2), 47 high-complexity (47), duplication 0.82% (0.82%); no `--update` needed |
| `npm test` (full) | tests 5768, pass 5758, fail 0, cancelled 0, skipped 10 |
| `npm run qa:ui` (pr) | pass 723, fail 3, untested 5, blocking 1 |
| `npm run qa:ui -- --matrix=nightly` | pass 2809, fail 59, untested 5, blocking 1 |

Not re-run this session (no source change since the previous QA report's passing results; last prep commit touched version/docs only): build, build:native, test:native, audit:release, bench:budgets, packaged key-vault check. Their results in the earlier QA-1.6.12 report (build ok, test:native 126/128 pass 0 fail, audit 0 advisories, vault hash + backend "vault" verified on dist/win-unpacked) are carried over, not re-verified here. The installer install check was also not run (see prep commit). Scarlett/ASIO soaks: untested (no QUIET).

## qa:ui pr failures (3)
- [high] driver: browser real OS clicks: ENVIRONMENT-BLOCKED (Bitdefender), allowed for private drafts (CURRENT-RULES §8). Required before any public release.
- [medium] gallery-mirage-1366x768@100: 0.20% vs 0.2% limit.
- [medium] gallery-hc-1366x768@100: 0.21% vs 0.2% limit.
Untested (medium): login, live, capture, image, documents (not in this build).

## qa:ui nightly failures (59 = 1 env-blocked high + 58 medium visual)
Previous nightly had 90 high visual fails (settings/profile/home/dialog-command-search); those are now 0. Remaining, all medium:
- music panel, studio/hardware/gray/pink/hc-light themes, 1366x768 and 1920x1080 at 100/150% (0.66–1.39%), plus 3440x1440 (0.27–0.33%)
- gallery, 1366x768 and 3440x1440 at 100% (0.20–0.26%, marginal)
- browser 1366x768@150, all themes except mirage-adjacent subset (1.16–1.56%)
Note: FIX-QA-1.6.12-nightly-baselines reported nightly pass 2832 / fail 36; this run shows 59, with extra marginal gallery (0.20–0.26%) and browser@150 rows, so some of these may be rendering variance between runs and need a look in the follow-up. These look like unrefreshed baselines for non-pr themes after a deliberate music/gallery/browser layout change; I did not blind-refresh them. Detail: `planning/reports/qa-ui-1.6.12.md`.

## Critical / high
- No critical.
- High: only the ENVIRONMENT-BLOCKED browser real-clicks driver (private drafts allowed).
- No other high open.

## Follow-ups
- Medium nightly visual diffs (music/gallery/browser): queued in `planning/queue-hold/3716a6-FIX-nightly-music-gallery-browser-baselines.md` as minor polish; needs a reviewed baseline pass, not blocking a private draft.

## Manager: delete
none

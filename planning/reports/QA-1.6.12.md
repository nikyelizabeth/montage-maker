# QA-1.6.12
Agent: cursor
Result: partial (gates re-run after FIX-QA + REVIEW fixes; nightly visual highs open → follow-up; browser real-clicks ENVIRONMENT-BLOCKED)
Commit under test: 719e554c4 on develop (package.json still says 1.6.11; prep bumps version)

## What / why
QA-1.6.12-followup finishes deferred/untested items from the first partial QA after FIX-QA-1.6.12 (token lint + pr-matrix settings/profile/browser baselines) and REVIEW-1.6.12-full / REVIEW-1.6.12b-fixes / FIX-1.6.12-rt-graph-reclaim / FIX-REVIEW-1.6.12-full-ml landed.

## Gate results (this session, verbatim summaries)
| Gate | Result |
|---|---|
| `npm run typecheck` | clean (`tsc --noEmit`, no output) |
| `npm run build` | ok ("built in 1.18s" client) |
| `npm run build:native` | ok (all targets linked) |
| `npm run test:native` | tests 128, pass 126, fail 0, skipped 2 |
| `npm run audit:release` | `{"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}`, OK no high/critical production advisories; packaged tree OK |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing (warn-only profile) |
| `npm run health:check` | OK after reviewed `--update` of `docs/benchmarks/health-baseline.json` (commit 719e554c4). Prior 20 serious rows = intentional 1.6.12 feature growth listed in FIX-QA-1.6.12 cp3 (4 cycles + complexity). |
| `npm test` | tests 5766, pass 5756, fail 0, cancelled 0, skipped 10 |
| `npm run qa:ui` (pr) | Checks: 731 \| pass 725 \| fail 1 \| untested 5 \| blocking 1 |
| `npm run qa:ui -- --matrix=nightly` | Checks: 2873 \| pass 2652 \| fail 216 \| untested 5 \| blocking 91 |

## Decisions (Codex / cursor)
1. **health `--update`:** Accepted. Same 20 rows FIX-QA reviewed as intentional 1.6.12 growth (matchFrame/sourceMonitor cycle, shared montage cycle, mixerSnapshot↔model, offlineHelp cycle; complexity from protocol/burn/plugin/modulation/validation). Safest in-scope option with Owns covering `docs/benchmarks/`. Recorded in commit 719e554c4.
2. **`music.mixAb` allow-list:** Closed by REVIEW-1.6.12-full (NO_PARAMS, undo/audit, no paths). No further manager hold.
3. **Browser real-clicks:** ENVIRONMENT-BLOCKED for private drafts (CURRENT-RULES §8). Failure mode still `bookmarkMenus.onBar === false` after successful Add clicks (see `planning/app/shots/browser-real-clicks-summary.json`). Must pass before any public release.
4. **Hardware Scarlett/ASIO soaks:** untested (no QUIET; not a release blocker per standing rule).
5. **Packaged key vault:** Verified against `dist/win-unpacked/resources/vault/` (electron-builder dir package, not a full NSIS install smoke): `mm-vault.exe` + `.sha256` hash match; `startVaultIfEnabled({ MM_KEY_VAULT: '1', requireHash: true })` → `backend: "vault"`. Vault stays dark unless env set.

## qa:ui pr (after FIX-QA baselines)
- design-tokens: pass
- settings / profile / browser visuals (mirage/light/hc × 1366/1920 × 100/150): pass
- Only blocking fail: browser real OS clicks (ENVIRONMENT-BLOCKED)
- Untested (medium): login, live, capture, image, documents (not in this build)

## qa:ui nightly
High visual fails (90) + 1 high driver + ~125 medium. High surfaces: settings 34, profile 28, home 24, dialog-command-search 4. Themes beyond the pr refresh (studio/hardware/gray/pink/hc-light) dominate settings/profile; 3440×1440 adds ultrawide drift even on mirage/light/hc. Same SettingsV1 / hardware-setup deliberate change that FIX-QA refreshed for pr themes only — needs a reviewed nightly baseline pass, not a blind refresh. Full list: `planning/reports/qa-ui-1.6.11.md` (Mode: nightly).

## Previously open — now closed
- REVIEW-1.6.12b-fixes: done (incl. internal-source take sealing coverage)
- REVIEW-1.6.12-full H1 RT graph reclaim: fixed (eadb9905f)
- FIX-REVIEW-1.6.12-full-ml: done
- design-token lint + pr settings/profile/browser baselines: FIX-QA
- health ratchet: accepted baseline this session
- `music.mixAb`: security-reviewed in REVIEW-1.6.12-full

## Still open / follow-up
- Nightly visual highs → `planning/queue/3716a5-FIX-QA-1.6.12-nightly-baselines.md` (before prep 3716c)
- Browser real-clicks ENVIRONMENT-BLOCKED (public-release gate)
- Hardware soaks: untested
- package.json version still 1.6.11 until prep

## Critical / high for private draft
- No critical.
- High open that block prep: nightly visual diffs (fix task above).
- High ENVIRONMENT-BLOCKED browser real-clicks: allowed for private drafts only.

## Manager: delete
none

## Commits this follow-up
- `719e554c4` — health baseline accept
- (this commit) — report, log, Status done, nightly fix follow-up

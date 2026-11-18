# QA-1.6.15 — release QA gate (rerun)

Agent: cursor  
Result: **done (drafts)**  
Commit under test: `069032932` on develop (package.json still 1.6.14; bump owned by PREP/R)  
Date: 2026-11-18  
Id: QA-1.6.15-rerun  
Report commit: `a97192d54`

## Journey status
No new journey regressions beyond full unit suite + qa:ui matrices. Combined / Music Video / export paths covered by `npm test` (0 fail). FIX-REVIEW-1.6.15-ml (follower, REC idle, hits/takes, Ctrl K assists) landed before this rerun; unit coverage for those paths is in the suite (6004 / 5994 pass).

## What / why
Re-run of the 1.6.15 QA gate after:
- FIX-QA-1.6.15-estimate-btn-a11y (`05c5f6103`) — cleared pr axe high on `.estimate-btn`
- FIX-REVIEW-1.6.15-ml (`069032932`) — REVIEW mediums/lows M1–M4 + L1–L13

Promoted Do: typecheck, health:check, full npm test, qa:ui pr + nightly. Extra CURRENT-RULES §6: build, build:native, audit:release, bench:budgets.

## Checkpoint — dependencies

| Depend | Status | Evidence |
|--------|--------|----------|
| QA-1.6.15 (prior) | done (was blocked) | prior report below; sha `162a06ada` |
| FIX-QA-1.6.15-estimate-btn-a11y | done | `planning/reports/FIX-QA-1.6.15-estimate-btn-a11y.md`; sha `05c5f6103` |
| FIX-REVIEW-1.6.15-ml | done | `planning/reports/FIX-REVIEW-1.6.15-ml.md`; sha `069032932`; CODEX-LOG done |

Worktree note on entry (NOT committed): dirty `planning/app/shots/fx-editors-cp3-*.png`, `planning/app/shots/qa-ui/*`, `planning/reports/FLAKY-CANDIDATES.md`, deleted planning/queue* leftovers, untracked `Testing/`, `native/audio-service/src/PluginHost.cpp.tail.txt`, `vendor/ffmpeg-public-safe/`, `planning/design/UX-ORGANISATION-MAP.md`. Gates ran against the live tree with those present.

## Gate results

| Gate | Result |
|---|---|
| `npm run typecheck` | clean (`tsc --noEmit`, no output) |
| `npm run build` | ok (electron-vite main/preload/renderer) |
| `npm run build:native` | ok (mm-audio-service + stubs/tests) |
| `npm run health:check` | **OK** — 11 cycles / 2 boundary / 52 high-complexity / dup 0.78% (matches baseline; no update) |
| `npm run audit:release` | OK: npm audit --omit=dev `{"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}` |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing |
| `npm test` (full, once) | tests 6004, pass 5994, fail 0, cancelled 0, skipped 10 |
| `npm run test:native` | **not run** (prior QA hung on pluginScan under contention; no QUIET slot; native binaries rebuilt this session via build:native) |
| `npm run qa:ui` (pr) | **PASS** — Checks 731 \| pass 724 \| fail 2 \| untested 5 \| **blocking 0** |
| `npm run qa:ui -- --matrix=nightly` | **PASS** — Checks 2873 \| pass 2853 \| fail 15 \| untested 5 \| **blocking 0** |
| Scarlett / ASIO record-mode soaks | untested (no `planning/QUIET`) |
| Browser real-OS-clicks | **ENVIRONMENT-BLOCKED** (Bitdefender) — allowed for private drafts; must pass before any public release |

## qa:ui pr (verbatim)

```
Result: PASS (no critical/high failure)
Checks: 731 | pass 724 | fail 2 | untested 5 | blocking 0
Mode: full (pr matrix)
```

| Severity | Check | Detail |
|---|---|---|
| medium | gallery-mirage-1366x768@100 | 0.20% (region x16-1362 y129-647) |
| medium | gallery-hc-1366x768@100 | 0.21% (region x16-1362 y129-647) |
| medium | untested ×5 | login, live, capture, image, documents |

axe `.estimate-btn` / video-mirage-1920x1080@100: **pass** (prior high cleared). design-tokens / one-off controls: **pass**.

## qa:ui nightly (verbatim; overwrote planning/reports/qa-ui-1.6.14.md)

```
Result: PASS (no critical/high failure)
Checks: 2873 | pass 2853 | fail 15 | untested 5 | blocking 0
Mode: full (nightly matrix)
```

15 medium visual fails: all **gallery** themes at 1366 and 3440 (0.20–0.26%). Same known gallery polish debt (`planning/queue-hold/3801z2c-FIX-QA-1.6.13-gallery-visual-polish.md`). No high/critical.

## Critical / high
- **Critical: none.**
- **High: none.** (prior axe estimate-btn high cleared by FIX-QA-1.6.15-estimate-btn-a11y)

## Exceptions (private drafts)
1. Browser real-OS-clicks ENVIRONMENT-BLOCKED (Bitdefender) — must pass before public release.
2. Scarlett / QUIET soaks untested.
3. `test:native` not run this session.

## Follow-ups
1. Gallery mediums — existing `planning/queue-hold/3801z2c-FIX-QA-1.6.13-gallery-visual-polish.md` (not a release blocker for private drafts).
2. Isolated `test:native` when no other agent holds plugin scan/host.
3. PREP-1.6.15 / R-1.6.15 may proceed for private drafts per this Result.

## Manager: delete
none

## Decisions
- Result **done (drafts)** — pr + nightly blocking 0; no critical/high open; browser-clicks ENVIRONMENT-BLOCKED allowed for private drafts per task text.
- Did not refresh any visual baselines (gallery already has a hold task; no reviewed cause table for a refresh).
- Version remains 1.6.14 in package.json; PREP/R owns the 1.6.15 bump.
- No new FIX queue files (no product-code blockers).

---

# Prior run (blocked on estimate-btn axe) — kept for history

Agent: cursor
Result: blocked
Commit under test: 60d116c89 on develop
Date: 2026-11-18

Prior pr: Checks 731 | pass 718 | fail 8 | untested 5 | **blocking 1** (axe `.estimate-btn` label-content-name-mismatch). Cleared by FIX `05c5f6103`. Full prior gate table and notes remain in git history at `162a06ada`.

# QA-1.6.16 — release QA gate

Agent: cursor  
Result: **blocked**  
Gate commit: `c60717967`  
Commit under test: `6647037c0` (develop; Depends FIX-UIREVIEW landed)  
Date: 2026-11-19 / 2026-11-20  
Id: QA-1.6.16  
package.json version under test: **1.6.15** (PREP owns the 1.6.16 bump)

## Journey status
No new unit-suite journey regressions: full `npm test` 6145 / 6135 pass / 0 fail / 10 skip after FIX-REVIEW-1.6.16-ml + FIX-UIREVIEW. Burn-in / watermark / Fit / exchange / music-analysis paths covered by that suite. Release blocked on design-tokens high (below), not on journey crashes.

## Dependencies

| Depend | Status | Evidence |
|--------|--------|----------|
| REVIEW-1.6.16 | **done** | CODEX-LOG `75efb61af` |
| FIX-REVIEW-1.6.16-ml | **done** | CODEX-LOG `fce2e8650` (+cp6); report `planning/reports/FIX-REVIEW-1.6.16-ml.md` (H1 fixed) |
| UIREVIEW-FIX-REVIEW-1.6.16-ml | **done** | CODEX-LOG (FAIL → fix queued; cap) |
| FIX-UIREVIEW-FIX-REVIEW-1.6.16-ml | **done** | CODEX-LOG `ed5e28baf` / Output `f25cd8349`; report done |

## Gates (summary)

| Gate | Result |
|------|--------|
| `npm run typecheck` | clean (`tsc --noEmit`) |
| `npm run health:check` | OK after intentional `--update` (cause table below) |
| `npm run audit:release` | 0 production advisories |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, **0 failing** |
| `npm run build` | ok (main / preload / renderer) |
| `npm run build:native` | ok (MSBuild Release targets) |
| `npm test` (full, once) | tests **6145**, pass **6135**, fail **0**, cancelled 0, skipped **10** |
| `npm run test:native` | **not run** (no QUIET; prior QAs hung under contention; native rebuilt this session) |
| `npm run qa:ui` (pr) | Checks **731** \| pass **722** \| fail **4** \| untested **5** \| **blocking 2** |
| `npm run qa:ui -- --matrix=nightly` | Checks **2873** \| pass **2851** \| fail **17** \| untested **5** \| **blocking 2** |
| Scarlett / ASIO soaks | untested (no `planning/QUIET`) |
| Browser real-OS-clicks | **ENVIRONMENT-BLOCKED** (Google interstitial + ECONNRESET / OS-click env; Bitdefender class) — allowed for private drafts; must pass before any public release |

## health:check cause table (baseline update)

`npm run health:check` initially failed with 9 complexity rows. All map to reviewed FIX-REVIEW-1.6.16-ml (and related) work; baseline updated via `npm run health:update` then re-check OK (11 cycles / 2 boundary / 56 high-complexity / dup 0.77%).

| Function | Change | Cause (FIX-REVIEW / related) |
|----------|--------|------------------------------|
| `src/main/render.ts::renderBatch#1` | 67 → 75 | H1 burn-in range/parts alignment + M6 burn-in cost |
| `src/shared/montage/lyrics.ts::applyLyricOp#1` | 49 → 68 | L7/L8 lyric word keep / refuse |
| `src/shared/exchange.ts::validateManifest#1` | NEW 61 | L1–L5 exchange lock / realpath / stem memory |
| `src/shared/music/analysis.ts::validateAnalysisData#1` | 51 → 57 | M2 outdated analyses |
| `src/shared/music/fitToLength.ts::fitToLength#1` | NEW 53 | M1 Fit cost bound |
| `src/renderer/.../FitToLengthDialog.tsx::FitToLengthDialog#1` | NEW 50 | Fit UI |
| `src/renderer/.../Mixer.tsx::Mixer#1` | 43 → 44 | incidental +1 |
| `src/shared/music/musicAnalysisStore.ts::effectiveMusic#1` | NEW 42 | analysis store |
| `src/renderer/.../Arrangement.tsx::Arrangement#1` | 40 → 41 | incidental +1 |

## qa:ui pr (verbatim summary; later overwritten by nightly report file)

```
Result: FAIL (release blocked)
Checks: 731 | pass 722 | fail 4 | untested 5 | blocking 2
Mode: full (pr matrix)
Test window mode: desktop
```

| Severity | Check | Detail |
|---|---|---|
| **high** | design-tokens | `src/renderer/src/preview/engine.ts` 2 raw colour (allowed 0) — `drawBurnIn` rgba black/white |
| **high** | browser real OS clicks | exit 1; File menu opened but page covered by Google "Choose Chrome" interstitial (shot `mirage-1366x768-menu-file-open.png`) — ENVIRONMENT |
| medium | gallery-mirage / gallery-hc @1366@100 | 0.20–0.21% (existing gallery polish hold) |
| medium | untested ×5 | login, live, capture, image, documents |

## qa:ui nightly (verbatim; `planning/reports/qa-ui-1.6.15.md`)

```
Result: FAIL (release blocked)
Checks: 2873 | pass 2851 | fail 17 | untested 5 | blocking 2
Mode: full (nightly matrix)
Test window mode: desktop
```

| Severity | Check | Detail |
|---|---|---|
| **high** | design-tokens | same engine.ts 2 raw colour |
| **high** | browser real OS clicks | exit 1; `ECONNRESET` on write — ENVIRONMENT |
| medium | gallery themes @1366 and @3440 | 0.20–0.26% — existing hold `3801z2c` / `3716a6` |
| medium | untested ×5 | same as pr |

## Critical / high
- **Critical: none.**
- **High (product, blocks done):** design-tokens raw colours in `preview/engine.ts` burn-in draw — queued `planning/queue/0200z2b-FIX-QA-1.6.16-design-tokens-burnin.md`.
- **High (environment, allowed for drafts):** browser real OS clicks — Google interstitial (pr) / ECONNRESET (nightly). Not a product FIX; must pass before public release.

## Follow-ups queued
1. `planning/queue/0200z2b-FIX-QA-1.6.16-design-tokens-burnin.md` (Id FIX-QA-1.6.16-design-tokens-burnin)
2. `planning/queue/0200z2z-QA-1.6.16-rerun.md` (Id QA-1.6.16-rerun, Depends the FIX)
3. PREP Depends updated: `QA-1.6.16, FIX-QA-1.6.16-design-tokens-burnin, QA-1.6.16-rerun` in `planning/queue/0200z3-PREP-1.6.16.md`
4. Gallery mediums — existing hold (not a new FIX)

## Entry dirty tree (NOT committed)
~436 unrelated dirty paths on entry (shots, checks, ALERT deletion, etc.). Listed for the log; not staged.

## Manager: delete
none (temp `planning/_qa-ui-*-start.txt` may be removed by manager)

## Decisions
- Result **blocked** — design-tokens high is a product gate failure; cannot claim `done (drafts)` until FIX + rerun clear it.
- Browser high classified ENVIRONMENT-BLOCKED for private drafts (task text + prior 1.6.11–1.6.15 practice); evidence: Google interstitial in pr shot, ECONNRESET in nightly.
- Health baseline ratchet accepted with cause table above (no extract-helpers pass in QA).
- Did not refresh visual baselines (gallery already held; no reviewed intentional chrome cause).
- Did not change product code in this QA session (Owns: reports / benchmarks / queue / LOG).

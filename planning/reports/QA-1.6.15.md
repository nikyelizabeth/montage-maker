# QA-1.6.15 — release QA gate

## Rerun attempt (QA-1.6.15-rerun) — 2026-11-18
Agent: cursor  
Result: **waiting**  
Detail: Depends unmet — `FIX-REVIEW-1.6.15-ml` still `planning/queue/0100z2a-FIX-REVIEW-1.6.15-ml.md` (Status: ready; no done log/report). `FIX-QA-1.6.15-estimate-btn-a11y` done at `05c5f6103`. Gates not started. Full note: `planning/reports/QA-1.6.15-rerun.md`.

---

# Prior run (blocked on estimate-btn axe)

Agent: cursor
Result: blocked
Commit under test: 60d116c89 on develop (package.json still 1.6.14; bump owned by PREP/R)
Date: 2026-11-18

## Journey status
No new journey regressions exercised beyond full unit suite + qa:ui matrices. Prior Combined / Music Video / export paths covered by `npm test` (0 fail). No journey harness run this session (not in the promoted Do list).

## What / why
QA gate for 1.6.15 after REVIEW-1.6.15 (`Result: done`, 0 critical/high; mediums/lows in `planning/queue-hold/3902z1m-FIX-REVIEW-1.6.15-ml.md`, also queued as `0100z2a`). Promoted Do: typecheck, health:check, full npm test, qa:ui pr + nightly. Extra CURRENT-RULES §6 gates also run: build, build:native, audit:release, bench:budgets.

## Checkpoint 1 — dependencies

| Depend | Status | Evidence |
|--------|--------|----------|
| REVIEW-1.6.15 | done | `planning/reports/REVIEW-1.6.15.md`; commit `60d116c89`; CODEX-LOG done line; 0 critical/high |

Worktree note on entry (NOT committed): dirty `planning/app/shots/fx-editors-cp3-*.png`, `planning/reports/FLAKY-CANDIDATES.md`, deleted planning/queue* leftovers from prior sessions, untracked `Testing/`, `native/audio-service/src/PluginHost.cpp.tail.txt`, `vendor/ffmpeg-public-safe/`. Gates ran against the live tree with those present.

## Gate results

| Gate | Result |
|---|---|
| `npm run typecheck` | clean (`tsc --noEmit`, no output) |
| `npm run build` | ok (electron-vite main/preload/renderer) |
| `npm run build:native` | ok (mm-audio-service + stubs/tests) |
| `npm run health:check` | first FAIL: `src/main/render.ts::renderBatch#1` complexity 61→67 (intentional R13-combined-mix Music Video sum path in `de34636af`). Reviewed; `node scripts/health/check.mjs --update`. Re-run: **OK** — 11 cycles / 2 boundary / 52 high-complexity / dup 0.78% |
| `npm run audit:release` | OK: npm audit --omit=dev `{"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}` |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing |
| `npm test` (full, once) | tests 5995, pass 5985, fail 0, cancelled 0, skipped 10 |
| `npm run test:native` | **not run** this session (prior QA hung on pluginScan under contention; no native product change under test since REVIEW). Deferred to isolated QUIET/slot. |
| `npm run qa:ui` (pr) | **FAIL (release blocked)** — Checks 731 \| pass 718 \| fail 8 \| untested 5 \| **blocking 1** |
| `npm run qa:ui -- --matrix=nightly` | **PASS** — Checks 2873 \| pass 2853 \| fail 15 \| untested 5 \| **blocking 0** |
| Scarlett / ASIO record-mode soaks | untested (no `planning/QUIET`) |
| Browser real-OS-clicks | **ENVIRONMENT-BLOCKED** (Bitdefender) — allowed for private drafts; must pass before any public release |

## qa:ui pr (verbatim summary; report later overwritten by nightly)
```
Result: FAIL (release blocked)
Checks: 731 | pass 718 | fail 8 | untested 5 | blocking 1
Mode: full (pr matrix)
```
| Severity | Check | Detail |
|---|---|---|
| **high** | axe video-mirage-1920x1080@100 | `label-content-name-mismatch(serious,1) .estimate-btn` |
| medium | jobs-light-1366x768@100 | 0.23% (region x728-1098 y99-110) |
| medium | gallery-mirage-1366x768@100 | 0.20% |
| medium | gallery-hc-1366x768@100 | 0.21% |
| medium | jobs-light-1366x768@150 | 0.37% |
| medium | video-hc-1366x768@150 | 0.58% |
| medium | jobs-light-1920x1080@100 | 0.33% |
| medium | jobs-light-1920x1080@150 | 0.38% |
| medium | untested ×5 | login, live, capture, image, documents |

design-tokens / one-off controls: **pass**.

## qa:ui nightly
```
Result: PASS (no critical/high failure)
Checks: 2873 | pass 2853 | fail 15 | untested 5 | blocking 0
Mode: full (nightly matrix)
```
15 medium visual fails: all **gallery** themes at 1366 and 3440 (0.20–0.26%). Same known gallery polish debt (`planning/queue-hold/3801z2c-FIX-QA-1.6.13-gallery-visual-polish.md`). No high in nightly (axe estimate-btn did not fire as high on this matrix).

## Critical / high
- **Critical: none.**
- **High (blocks Result done):** pr-matrix axe `label-content-name-mismatch` on `.estimate-btn` (ToolbarEstimate / SplitToolbarEstimate / MusicToolbarEstimate — visible `{label}` vs long `aria-label`). Follow-up: `planning/queue/0100z2b-FIX-QA-1.6.15-estimate-btn-a11y.md` (Status: ready). `0100z2z-QA-1.6.15-rerun` Depends updated to include this FIX.

## Exceptions (private drafts)
1. Browser real-OS-clicks ENVIRONMENT-BLOCKED (Bitdefender) — must pass before public release.
2. Scarlett / QUIET soaks untested.
3. `test:native` not run this session.

## Follow-ups
1. `planning/queue/0100z2b-FIX-QA-1.6.15-estimate-btn-a11y.md` — clear pr blocking high (and optional jobs-light / video-hc mediums).
2. `planning/queue/0100z2a-FIX-REVIEW-1.6.15-ml.md` — REVIEW mediums/lows (already queued).
3. `planning/queue/0100z2z-QA-1.6.15-rerun.md` — re-run gates after FIX-REVIEW + estimate-btn FIX.
4. Gallery mediums — existing `planning/queue-hold/3801z2c-FIX-QA-1.6.13-gallery-visual-polish.md`.
5. Isolated `test:native` when no other agent holds plugin scan/host.

## Manager: delete
none

## Decisions
- Result **blocked** — pr qa:ui blocking high open; cannot claim `done (drafts)` under CURRENT-RULES §6.
- Health baseline updated intentionally for `renderBatch#1` 61→67 from reviewed R13-combined-mix (`docs/benchmarks/health-baseline.json`).
- Did not refresh any visual baselines during QA (high is a11y code; gallery already has a hold task; jobs-light/video-hc left for FIX cp2 or hold).
- Version remains 1.6.14 in package.json; PREP/R owns the 1.6.15 bump.
- Queue prefix `0100z2b` (not literal `3902z2a`) so the FIX sorts before `0100z2z` rerun; series noted in the FIX file.

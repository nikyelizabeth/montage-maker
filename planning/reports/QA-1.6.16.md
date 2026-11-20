# QA-1.6.16 — release QA gate

Agent: cursor  
Result: **done (drafts)** (via QA-1.6.16-rerun)  
Prior Result: blocked (design-tokens HIGH) — see history below  
Gate / rerun commit under test: `a60d737fa` / FIX `67a0eaaa8`  
Date: 2026-11-19 / 2026-11-20  
Id: QA-1.6.16 (+ QA-1.6.16-rerun)  
package.json version under test: **1.6.15** (PREP owns the 1.6.16 bump)

Rerun detail: `planning/reports/QA-1.6.16-rerun.md`.

## Journey status
No new unit-suite journey regressions: full `npm test` 6145 / 6135 pass / 0 fail / 10 skip after FIX-REVIEW-1.6.16-ml + FIX-UIREVIEW + FIX-QA design-tokens. qa:ui pr + nightly **blocking 0** on rerun.

## Dependencies

| Depend | Status | Evidence |
|--------|--------|----------|
| REVIEW-1.6.16 | **done** | CODEX-LOG `75efb61af` |
| FIX-REVIEW-1.6.16-ml | **done** | CODEX-LOG `fce2e8650` (+cp6); H1 fixed |
| UIREVIEW-FIX-REVIEW-1.6.16-ml | **done** | CODEX-LOG (FAIL → fix; cap) |
| FIX-UIREVIEW-FIX-REVIEW-1.6.16-ml | **done** | CODEX-LOG `ed5e28baf` / Output `f25cd8349` |
| FIX-QA-1.6.16-design-tokens-burnin | **done** | CODEX-LOG `67a0eaaa8` / Output `a60d737fa` |
| QA-1.6.16-rerun | **done (drafts)** | this session; report `QA-1.6.16-rerun.md` |

## Gates — rerun (authoritative)

| Gate | Result |
|------|--------|
| `npm run typecheck` | clean |
| `npm run health:check` | OK (baseline match; no update) |
| `npm run audit:release` | 0 production advisories |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, **0 failing** |
| `npm run build` | ok |
| `npm run build:native` | ok |
| `npm test` (full, once) | **6145** / **6135** pass / **0** fail / **10** skip |
| `npm run test:native` | not run (no QUIET) |
| `npm run qa:ui` (pr) | **731** / **724** / **2** / **5** \| **blocking 0** |
| `npm run qa:ui -- --matrix=nightly` | **2873** / **2853** / **15** / **5** \| **blocking 0** |
| Browser real-OS-clicks | **pass** (pr + nightly) |
| Scarlett / ASIO | untested |

## Critical / high
- **Critical: none.**
- **High: none.** Prior design-tokens HIGH cleared by FIX-QA-1.6.16-design-tokens-burnin (`67a0eaaa8`).

## Medium (non-blocking)
Gallery visual diffs @1366 and @3440 (0.20–0.26%) — existing hold. Untested pages: login, live, capture, image, documents.

## PREP
`planning/queue/0200z3-PREP-1.6.16.md` Depends: `QA-1.6.16, FIX-QA-1.6.16-design-tokens-burnin, QA-1.6.16-rerun` — all satisfied for drafts.

---

## History — first QA-1.6.16 session (blocked)

Gate commit: `c60717967` · Commit under test then: `6647037c0`

| Gate | Result |
|------|--------|
| typecheck / health(update+cause) / audit / bench / build / native | ok |
| npm test | 6145 / 6135 / 0 fail / 10 skip |
| qa:ui pr | 731 / 722 / 4 / 5 \| **blocking 2** |
| qa:ui nightly | 2873 / 2851 / 17 / 5 \| **blocking 2** |

Blocking then: design-tokens HIGH (`preview/engine.ts` burn-in rgba) + browser ENVIRONMENT high. FIX `0200z2b` + rerun `0200z2z` queued.

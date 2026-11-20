# QA-1.6.16-rerun — release QA gate (after design-tokens FIX)

Agent: cursor  
Result: **done (drafts)**  
Commit under test: `a60d737fa` / product FIX `67a0eaaa8` on develop  
Report commit: `c74a69be5`  
Date: 2026-11-20  
Id: QA-1.6.16-rerun  
package.json version under test: **1.6.15** (PREP owns the 1.6.16 bump)

Canonical detail also mirrored into `planning/reports/QA-1.6.16.md`.

## Journey status
No new unit-suite journey regressions: full `npm test` 6145 / 6135 pass / 0 fail / 10 skip. Burn-in / watermark / Fit / exchange / music-analysis paths covered. qa:ui pr + nightly **blocking 0** after FIX-QA-1.6.16-design-tokens-burnin.

## What / why
Re-run of the 1.6.16 QA gate after:
- QA-1.6.16 blocked on design-tokens HIGH (`src/renderer/src/preview/engine.ts` burn-in raw rgba) + browser ENVIRONMENT high
- FIX-QA-1.6.16-design-tokens-burnin (`67a0eaaa8`) — `design-check-allow` on `drawBurnIn` stroke/fill

## Dependencies

| Depend | Status | Evidence |
|--------|--------|----------|
| QA-1.6.16 | done (blocked) | CODEX-LOG `c60717967`; report `planning/reports/QA-1.6.16.md` |
| FIX-QA-1.6.16-design-tokens-burnin | **done** | CODEX-LOG `67a0eaaa8` / Output `a60d737fa` |

## Gates (summary)

| Gate | Result |
|------|--------|
| `npm run typecheck` | clean (`tsc --noEmit`) |
| `npm run health:check` | OK — 11 cycles / 2 boundary / 56 high-complexity / dup 0.77% (matches baseline; **no update**) |
| `npm run audit:release` | 0 production advisories |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, **0 failing** |
| `npm run build` | ok (main / preload / renderer) |
| `npm run build:native` | ok (MSBuild Release targets) |
| `npm test` (full, once) | tests **6145**, pass **6135**, fail **0**, cancelled 0, skipped **10** |
| `npm run test:native` | **not run** (no QUIET; prior QAs hung under contention; native rebuilt this session) |
| `npm run qa:ui` (pr) | Checks **731** \| pass **724** \| fail **2** \| untested **5** \| **blocking 0** |
| `npm run qa:ui -- --matrix=nightly` | Checks **2873** \| pass **2853** \| fail **15** \| untested **5** \| **blocking 0** |
| Scarlett / ASIO soaks | untested (no `planning/QUIET`) |
| Browser real-OS-clicks | **pass** on both pr and nightly this run (driver row). Historical ENVIRONMENT class (Bitdefender / Google interstitial) remains a public-release risk if it flakes; listed as draft exception class only if it fails. |

## qa:ui pr (verbatim; saved before nightly overwrite)

```
Result: PASS (no critical/high failure)
Checks: 731 | pass 724 | fail 2 | untested 5 | blocking 0
Mode: full (pr matrix)
Test window mode: desktop
Focus log: 90 events (suppress 0, steal 3, reveal 37, moved to desktop 19)
```

| Severity | Check | Detail |
|---|---|---|
| medium | gallery-mirage / gallery-hc @1366@100 | 0.20–0.21% (existing gallery polish hold) |
| medium | untested ×5 | login, live, capture, image, documents |
| — | design-tokens | **pass** (prior HIGH cleared by FIX) |
| — | browser real OS clicks | **pass** |

## qa:ui nightly (verbatim; `planning/reports/qa-ui-1.6.15.md`)

```
Result: PASS (no critical/high failure)
Checks: 2873 | pass 2853 | fail 15 | untested 5 | blocking 0
Mode: full (nightly matrix)
Test window mode: desktop
Focus log: 116 events (suppress 0, steal 3, reveal 49, moved to desktop 25)
```

| Severity | Check | Detail |
|---|---|---|
| medium | gallery themes @1366 and @3440 | 0.20–0.26% — existing hold |
| medium | untested ×5 | same as pr |
| — | design-tokens | **pass** |
| — | browser real OS clicks | **pass** |

## Critical / high
- **Critical: none.**
- **High: none.** Prior design-tokens product HIGH cleared by FIX-QA-1.6.16-design-tokens-burnin.

## Follow-ups
- Gallery mediums — existing hold (not a new FIX)
- PREP-1.6.16 Depends already include `QA-1.6.16, FIX-QA-1.6.16-design-tokens-burnin, QA-1.6.16-rerun` (`planning/queue/0200z3-PREP-1.6.16.md`)

## Entry dirty tree (NOT committed)
Large unrelated dirty set on entry (shots, checks, queue leftovers, ALERT deletion, untracked `Testing/`, `PluginHost.cpp.tail.txt`, `vendor/ffmpeg-public-safe/`, etc.). Listed for the log; not staged.

## Manager: delete
- `planning/reports/qa-ui-1.6.16-pr-rerun.md` (session copy of pr report before nightly overwrite; optional)

## Decisions
- Result **done (drafts)** — blocking 0; design-tokens high cleared; no critical/high open.
- Browser clicks **passed** this rerun; no ENVIRONMENT fail to list. Drafts still OK if it flakes again as env (task text).
- Health baseline unchanged (no ratchet).
- Did not refresh visual baselines (gallery already held).
- Did not change product code (Owns: reports / benchmarks / queue / LOG / TASK).
- `test:native` / Scarlett left untested (not treated as product high; hardware lack = untested).

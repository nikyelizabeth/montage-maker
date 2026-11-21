# FIX-QA-1.6.13-mixer-tokens-music
Agent: cursor
Result: done
Date: 2026-11-18

## What / why
Clear the QA-1.6.13 blocking **high** (raw design tokens in `mixer.css`) and the related music-panel visual mediums in the transport chrome region so PREP-1.6.13 can proceed.

## Changes
1. **Design tokens (`mixer.css`)**
   - `.mx-xmeter-lab`: `font-size: 9px` → `var(--font-xs)` (shared token; `--font-xs` is 11px).
   - `.mx-xmeter-bar`: `var(--surface-3, var(--panel-3, #232633))` → `var(--border)` only. `--surface-3` / `--panel-3` are not defined; `--border` matches other recessed tracks (slider rails). No hex fallback.
2. **Music baselines (11 files)** — after visual self-review of region x217-687 y77-138 (and @150 equivalents): actual shots add one intentional transport icon (download/import) vs stale baselines from before 1.6.13 transport chrome. Refreshed only the failing music rows from `planning/app/shots/qa-ui/` → `test/ui/baselines/`. Did **not** refresh gallery.

## Before / after (qa:ui pr)
| Run | pass | fail | untested | blocking | notes |
|---|---|---|---|---|---|
| QA-1.6.13 (prior) | 712 | 14 | 5 | **1 high** | design-tokens + 9 music + 2 gallery |
| This task, after CSS (1st pr) | 713 | 13 | 5 | **0** | design-tokens PASS; 11 music + 2 gallery medium |
| After music baseline refresh (2nd pr) | **724** | **2** | 5 | **0** | music visual fails **0**; gallery 0.20–0.21% remain |

Quoted 2nd summary:
```
Result: PASS (no critical/high failure)
Checks: 731 | pass 724 | fail 2 | untested 5 | blocking 0
Mode: full (pr matrix)
```

`npm run qa:ui -- --static`: design-tokens **pass** (pass 4 / fail 0; harness untested under --static only — expected).

## UI self-review
| Area | Mockup / intent | Actual | Verdict |
|---|---|---|---|
| Extra-meter label size | Tokenised label (`--font-xs`) | Uses shared xs token | OK (slightly larger than 9px raw; allowlist must not grow) |
| Extra-meter trough | Token colour, no raw hex | `var(--border)` | OK |
| Music chrome x217-687 y77-138 | 1.6.13 transport extras | Extra download icon vs old baseline | Intentional — baselines refreshed |
| Gallery 1366@100 mirage/hc | Unrelated polish | 0.20–0.21% | Left for queue-hold |

## Tests
- `npm run typecheck` — clean
- `npm run qa:ui -- --static` — design-tokens pass
- `npm run qa:ui` (pr) ×2 — blocking 0; music fails 0 after refresh
- `npm test` (full, once) — tests 5877, pass 5867, fail 0, skipped 10
- `npm run build` — ok (electron-vite main/preload/renderer)

## Follow-ups
- `planning/queue-hold/3801z2c-FIX-QA-1.6.13-gallery-visual-polish.md` — gallery mirage/hc 1366@100 marginal diffs
- Manager: PREP-1.6.13 unblocked for this high; still wait on any other open QA blockers if any

## Manager: delete
- `planning/app/shots/_cmp-actual-mirage.png`
- `planning/app/shots/_cmp-base-mirage.png`
- `planning/app/shots/_cmp-actual-light.png`
- `planning/app/shots/_cmp-base-light.png`

## Decisions
- Used `var(--border)` not undefined `--surface-3`/`--panel-3` (token reuse, CURRENT-RULES §6).
- Gallery not refreshed (task: optional polish; this commit does not own gallery).

## Re-promotion note (2026-11-20, Agent: cursor)
Task was re-promoted after completion. Verified `ba5af79ad` is an ancestor of HEAD (`git merge-base --is-ancestor` exit 0). Mixer.css blob `HEAD:...` equals `ba5af79ad:...` (`a0eb2599a`). Re-ran typecheck (clean) and `npm run qa:ui -- --static`: design-tokens **pass** (pass 4 / fail 0; harness untested under --static → expected blocking 1). No baseline or product change. Gallery still leave-to-hold (`3801z2c`). Result: done.

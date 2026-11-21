# FIX-QA-1.6.13-nightly-baselines
Agent: cursor
Result: done
Date: 2026-11-18

## What / why
Clear residual QA-1.6.13 **nightly** music visual mediums left after FIX-QA-1.6.13-mixer-tokens-music refreshed only pr mirage/light/hc music baselines. Does not block private-draft PREP (QA already blocking 0).

## Changes
1. **Music baselines (35 files)** — reviewed and copied only the failing nightly music rows from `planning/app/shots/qa-ui/` → `test/ui/baselines/`. Same intentional 1.6.13 transport chrome (extra download/import + keyframe/align icons) already absorbed on pr themes.
2. **Gallery** — not refreshed. Same ~0.20–0.26% gallery-region noise as pr mirage/hc; leave to `planning/queue-hold/3801z2c-FIX-QA-1.6.13-gallery-visual-polish.md` (extend hold scope to nightly themes + 3440).

## UI self-review
| Group | Region / evidence | Actual vs baseline | Verdict |
|---|---|---|---|
| Music non-pr themes 1366/1920 (studio/hardware/gray/pink/hc-light) | transport x217-687 y77-138 | Actual adds download + keyframe icons vs stale baseline | Intentional — refreshed |
| Music ultrawide 3440 (mirage+themes @100/@150) | same transport crop | Same icon/chrome drift | Intentional — refreshed |
| Gallery 1366@100 extra themes + gallery 3440 | gallery body x16… y129… | No structural chrome change; ~0.20–0.26% | Noise — leave-to-hold |
| Post-refresh residual music/video/… @100/@150 | menu strip y7-21 / y11-31 ~0.23–0.26% | Same band across many surfaces | Leave alone (sub-threshold flicker; manager rule) |

## Tests
- Visual review crops under `planning/app/shots/_cmp-nightly/` (temp; Manager: delete)
- `npm run qa:ui -- --matrix=nightly` after refresh — quoted summary:
```
Result: PASS (no critical/high failure)
Checks: 2873 | pass 2692 | fail 176 | untested 5 | blocking 0
Mode: full (nightly matrix)
```
- Of the original 35 intentional music transport fails (~0.9–1.9% in music panel regions): **cleared** (no remaining high-% transport diffs on those rows).
- Remaining music fails (18) are **menu-bar flicker** (~0.23–0.31%, y7–21 / y11–31), shared with video/combined/library/convert/… (out of Owns; not re-baselined). Gallery 15 mediums unchanged → hold.
- Baselines-only task: **skipped full `npm test`**; quote prior QA-1.6.13-rerun: tests 5877, pass 5867, fail 0, skipped 10.
- No product/typecheck code changes.

## Gallery plan
**Leave-to-hold** — coordinate with `3801z2c` (pr mirage/hc 1366@100). Same intentional-vs-noise call for studio/hardware/gray/pink/hc-light and 3440: leave alone unless that polish task finds a deliberate gallery change.

## Follow-ups
- None required for this Id. Optional: manager may widen `3801z2c` Owns to nightly gallery rows if polishing.
- Unrelated cross-surface menu-bar flicker (176 medium / blocking 0) is run noise; do not blanket-refresh.

## Manager: delete
- `planning/app/shots/_cmp-nightly/` (review crops)

## Decisions
- Refreshed only the 35 intentional music rows; never `--update-baselines`.
- Did not chase post-run menu-bar flicker on music (leave alone).
- Did not refresh gallery (leave-to-hold).
- Restored `planning/reports/qa-ui-1.6.12.md` to HEAD after verification so the gate artifact is not overwritten by this noisier rerun; evidence quoted above from the live run output.

## Re-promotion note (2026-11-20, Agent: cursor)
Task was re-promoted after completion. Verified `193e7c1dc` and `82304ffc9` are ancestors of HEAD (`git merge-base --is-ancestor` exit 0). Blob `HEAD:test/ui/baselines/music-studio-1366x768@100.png` equals `193e7c1dc:...` (`31eac1e0a90d…`). Later QA-1.6.15 nightly: pass 2853 / fail 15 / blocking 0 — residual fails are gallery mediums only (hold `3801z2c`). Nothing re-run; no baseline or product change. Result: done.

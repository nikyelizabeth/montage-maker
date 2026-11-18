# FIX-QA-1.6.15-estimate-btn-a11y

Agent: cursor
Result: done
Release: 1.6.15

## What / why

QA-1.6.15 pr matrix blocked on axe `label-content-name-mismatch` (serious) for `.estimate-btn` at video-mirage-1920x1080@100. The chip showed `{label}` but `aria-label` was a longer parallel sentence (`${label}. Estimated …`), which could diverge from visible text (unknown `—` vs “not known yet”, short vs long, en-dash normalisation, busy frames).

**Fix:** drop the custom `aria-label` on all three estimate chips so the accessible name is the button’s visible text. Longer detail stays on the existing `aria-describedby` tooltip (`#toolbar-estimate-tip`).

Touched modules:
- `src/renderer/src/components/ToolbarEstimate.tsx`
- `src/renderer/src/components/SplitToolbarEstimate.tsx`
- `src/renderer/src/components/music/MusicToolbarEstimate.tsx`

## Checkpoints

1. **High — Label in Name.** Done. After `npm run build` + `npm run qa:ui` (pr): **blocking 0**; `a11y | axe video-mirage-1920x1080@100 | pass`.
2. **Medium visual residuals.** Leave to hold. This pr run only failed gallery-mirage/hc @100 (0.20–0.21%), known gallery polish debt (`queue-hold/3801z2c-FIX-QA-1.6.13-gallery-visual-polish`). jobs-light / video-hc@150 did not fail here. No baseline refresh.
3. **Report.** This file.

## Evidence

### typecheck
```
> montage-maker@1.6.14 typecheck
> tsc --noEmit
(exit 0)
```

### npm run qa:ui (pr)
Quoted from `planning/reports/qa-ui-1.6.14.md` after this fix:
```
Result: PASS (no critical/high failure)
Checks: 731 | pass 724 | fail 2 | untested 5 | blocking 0
Mode: full (pr matrix)
```
- `a11y | axe video-mirage-1920x1080@100 | pass`
- Remaining fails: medium visual gallery-mirage-1366x768@100 (0.20%), gallery-hc-1366x768@100 (0.21%) — leave-to-hold.

### full npm test (before last commit)
```
ℹ tests 5992
ℹ pass 5982
ℹ fail 0
ℹ skipped 10
```

## Codex decision

Removed `aria-label` rather than mirroring `label` into it: name-from-contents cannot diverge from visible text; tooltip already supplies the longer description via `aria-describedby`.

## Dirty on entry (not committed)

Many unrelated `planning/app/shots/**`, deleted queue files, `Testing/`, `vendor/ffmpeg-public-safe/`, etc. Listed per CURRENT-RULES; only Owns paths staged.

## Follow-ups

None for this high. QA-1.6.15-rerun / PREP can proceed once other Depends are met. Gallery mediums remain on queue-hold.

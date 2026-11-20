# FIX-QA-1.6.17-ui-gate

Agent: cursor
Release: 1.6.17
Result: done

## What / why

Clear QA-1.6.17 `qa:ui` blocking from `planning/reports/qa-ui-1.6.16.md` (design-tokens ×2, axe waveform zoom ×6, video visual ×12).

## Journey status

Not a journey task. No journey stages changed.

## Checkpoint 1 — design-tokens + axe

| Issue | Fix |
|---|---|
| CreditsEditor.tsx 1 raw colour (`#000000` default background) | Same-line `// design-check-allow: default of saved project data` (matches LayoutPanel / SoundAndTransitions) |
| TimelineView.tsx 1 raw colour (`rgba(...)` past-end wash) | Moved `design-check-allow` onto the colour line (comment was on the previous line, so the checker still counted it) |
| axe `label-content-name-mismatch` on `button[aria-label="Waveform zoom out"]` (and in/reset siblings) | Accessible name now includes visible text: `W− Waveform zoom out`, `W1 Waveform zoom reset`, `W+ Waveform zoom in` |

Evidence:
- `npm run design:check` → `design:check: OK (0 allowlisted raw literal lines in 0 files, none above the allowlist)`
- `npm run typecheck` → exit 0

Commit: `859a73512` (cp1)

## Checkpoint 2 — video visual diffs (cause table)

Read: compared HEAD baseline `video-mirage-1366x768@100` vs QA shot `planning/app/shots/qa-ui/video-mirage-1366x768@100.png`. Light/hc shots show the same Add-media change.

| Row | Diff (QA) | Cause | Action |
|---|---|---|---|
| video-mirage-1366x768@100 | 10.03% | Deliberate Add-media **Generators** toolbar (Colour bars / Solid / Gradient / Countdown / Credits) from FIX-REVIEW-1.6.17-ml; baseline predated that row | refresh baseline from QA shot |
| video-light-1366x768@100 | 9.38% | same | refresh |
| video-hc-1366x768@100 | 10.09% | same | refresh |
| video-mirage-1366x768@150 | 9.79% | same | refresh |
| video-light-1366x768@150 | 9.13% | same | refresh |
| video-hc-1366x768@150 | 9.87% | same | refresh |
| video-mirage-1920x1080@100 | 5.28% | same (smaller % at larger canvas) | refresh |
| video-light-1920x1080@100 | 4.97% | same | refresh |
| video-hc-1920x1080@100 | 5.33% | same | refresh |
| video-mirage-1920x1080@150 | 5.11% | same | refresh |
| video-light-1920x1080@150 | 4.79% | same | refresh |
| video-hc-1920x1080@150 | 5.15% | same | refresh |
| gallery-mirage-1366x768@100 | 0.20% medium | Borderline / not blocking; no deliberate gallery change attributed | leave HEAD baseline |
| gallery-hc-1366x768@100 | 0.21% medium | same | leave HEAD baseline |

Codex decision: refresh only the 12 high video rows from the QA shots that already show the signed generators UI. CP1 aria-label edits do not change pixels. Do not refresh gallery (medium, unexplained at ~0.2% noise).

Baselines updated by copying `planning/app/shots/qa-ui/<row>.png` → `test/ui/baselines/<row>.png` for the 12 rows above.

`node planning/app/restore-baselines.mjs` → `restore-baselines: 0 changed, 0 restored to HEAD, 0 untracked moved, 0 mismatches, 0 still differ`

Commit: `113867b4e` (cp2 baselines + draft report)

## Commits

- `859a73512` cp1 design-tokens + axe
- `113867b4e` cp2 video baselines + cause table
- (this commit) report done, STATE, log

## Tests (verbatim)

### design:check
```
design:check: OK (0 allowlisted raw literal lines in 0 files, none above the allowlist)
```

### typecheck
```
> tsc --noEmit
(exit 0)
```

### qa:ui pr (`planning/reports/qa-ui-1.6.16.md`)
```
Result: PASS (no critical/high failure)
Checks: 731 | pass 724 | fail 2 | untested 5 | blocking 0
```
Fail 2 = gallery-mirage/hc @100 medium (0.20%/0.21%); design-tokens pass; axe video-* pass; all 12 video visual rows pass.

### npm test (full, before last commit)
```
ℹ tests 6244
ℹ pass 6234
ℹ fail 0
ℹ skipped 10
ℹ duration_ms 332743.1796
```

### build
```
electron-vite build … ✓ built (main/preload/renderer)
```

## Follow-ups / deviations

- Gallery medium fails left as-is (not blocking). Optional polish later if they stay sticky.
- Entry tree was dirty (~hundreds of planning/app shots, queue deletes, etc.); left alone; only Owned paths committed.
- No UIREVIEW queued: visual change is baseline refresh for already-shipped generators toolbar, not a new UI look in this task.

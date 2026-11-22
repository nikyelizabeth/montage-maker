# QA-1.8.0 — Advanced timeline part 1

Agent: Claude
Result: partial (gate NOT passed: `health:check` fails; no critical/high functional defect found)

## Results (real output)
| Check | Result |
|---|---|
| `npm run typecheck` | clean (tsc --noEmit, no output) |
| `npm test` | `tests 7018 / pass 7006 / fail 0 / cancelled 0 / skipped 12` |
| `npm run build` | electron-vite built main, preload, renderer, no errors (only INEFFECTIVE_DYNAMIC_IMPORT warnings) |
| `npm run audit:release` | OK: no high/critical production advisories (`low:1`, katex, already recorded as deferred to 5225) |
| `npm run bench:budgets` | `25 metrics, 5 unmeasured, 0 warning (warn-only profile), 0 failing` |
| `npm run journeys` | J1 45/45, 22/22, 58/58 checks passed; J1 Musician 5 passing / 5 possible; Music Video reference production 58/58 |
| `npm run docs:map:check` | was stale; regenerated with `npm run docs:map` (2999 files, docs/MAP.md diff 5+/5-) |
| `npm run health:check` | **FAILED** — 4 new serious regressions (below) |
| native build / test:native | not run: no native changes in 1.8.0 part 1 (RT audio code untouched) |
| `qa:ui` | not run in this session (no UI baseline changes were part of the QA scope) |

## health:check failures (verbatim)
```
FAIL Complexity grew in already-high function: src/renderer/src/components/TextPanel.tsx::TextInspector#1 61 -> 67
FAIL Complexity grew in already-high function: src/renderer/src/components/ModelDialog.tsx::ModelDialog#1 45 -> 50
FAIL NEW high-complexity function: src/renderer/src/components/LibraryView.tsx::Browser#1 = 42 (threshold 40)
FAIL NEW high-complexity function: src/renderer/src/components/timelineViewPointerMove.ts::applyTimelinePointerDrag#1 = 41 (threshold 40)
Health check FAILED: 4 new serious regression(s).
```
Maintainability regressions, not data-loss/security defects (severity medium). Not hidden by baseline update. Fix queued: `planning/queue/1700z2a-FIX-QA-1.8.0-health.md` (sorts before PREP 1700z3).

## Confirmations requested
- **Ramp preview/export parity**: `test/rampRender.test.ts` (expression vs `rampOutputAt`) and `test/speedRamp*.test.ts` present and passing in the full suite.
- **Manager note (real FFmpeg ramp render)**: added `test/rampRenderReal.test.ts` — renders two ramp fixtures with `vendor/ffmpeg/ffmpeg.exe` (`setpts='<rampSetptsExpr>'`, 120 frames each, `-fps_mode passthrough`) and compares every frame's real output pts to the model: `✔ ramp render 0`, `✔ ramp render 1` (2 pass, 0 fail); frame count preserved, every frame within 2 ms of `rampOutputAt`. Skips if the vendored FFmpeg is absent.
  - Observation (not a defect today): the check only passes after `settb=1/90000`. On a coarse input time base (lavfi default 1/30) the expression result truncates (frame 1 got pts 0 instead of 0.033). Real media normally has a fine time base (1/90000, 1/15360), and the `fps` filter follows, but a constant-frame-rate source with a 1/fps time base could show slight timing error. Recommend adding `settb=1/90000` before the ramp `setpts` in `timeRemap` — **deferred, low**, needs an owner-visible export change so left to a follow-up (record in HANDOFF).
- **RT safety**: no changes under native/audio; DAW RT tests ran in the full suite (0 fail).
- **Shortcut editor regression**: no failing shortcut/keybinding tests in the full suite (0 fail).
- No new items in docs/automation/exposed-commands.json checked by the suite (0 fail).

## Flaky
No fail-then-pass observed; FLAKY.md not changed.

## Follow-ups
- `FIX-QA-1.8.0-health` (queued, must run before PREP-1.8.0 and re-run `npm run health:check`).
- Low: `settb` before ramp `setpts` (see above).

## Files changed
test/rampRenderReal.test.ts (new), docs/MAP.md (regenerated), planning/queue/1700z2a-FIX-QA-1.8.0-health.md, this report, CODEX-LOG.md.

# QA-1.7.2 report
Agent: claude
Result: partial (no critical/high security or data-loss findings; 2 gate failures filed as FIX-QA-1.7.2-health-map, queue/1400z2a)

## Results (real output)
| Check | Result |
|---|---|
| `npm run typecheck` | clean (tsc --noEmit, no output) |
| `npm test` | tests 6889, pass 6877, fail 0, cancelled 0, skipped 12 (136 s) |
| `npm run build` | OK (electron-vite, main + preload + renderer built); two INEFFECTIVE_DYNAMIC_IMPORT warnings only |
| `npm run health:check` | **FAIL**: 3 new serious regressions: `src/shared/library.ts::applyOp#1` 91 -> 97; NEW `LibraryView.tsx::browserShellMain#1` = 44 (threshold 40); NEW `image/ImageWorkspace.tsx::ImageWorkspace#1` = 42 (threshold 40). Cycles 11 (baseline 11), boundary violations 2 (2), duplication 0.88% (0.77%) |
| `npm run audit:release` | OK: no high/critical production advisories; npm audit: 1 low (katex, known and deferred to 5225); no npm ffmpeg in packaged tree |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing (warn-only profile) |
| `npm run docs:map:check` | **FAIL**: docs/MAP.md is stale |
| `npm run journeys` | J1 45/45, J1 stage 4 22/22, Music Video reference production 58/58 checks passed; J1 5 passing / 5 possible / 8 total |
| Image suites (`image-large-budget`, `image-metadata-privacy`, `image-studio-export`) | 13/13 pass. 24 MP turn/crop export 468 ms (budget 6000 ms), preview 67 ms; 2 MP graded export 136 ms with event-loop ticks 12; EXIF/GPS kept by default and stripped on opt-in; protected source refused with no plaintext output; decoy cannot reach the image channels |
| build:native / test:native | not run: no native files touched by 1.7.2 (untested) |
| qa:ui / design:check | not run (the pr matrix needs ~14 min in the background); untested here |

## Explicit confirmations
- Protected/encryption suites: all inside the full `npm test` run with 0 failures; nothing quarantined, no failures, so nothing added to docs/FLAKY.md.
- No second image pipeline: not verified by a dedicated check beyond the build/test output.
- No GPL/Lensfun: package.json has no lensfun/libraw/GPL entries.
- docs/automation/exposed-commands.json: only the pre-existing `sendTo.imageToLive`; no Image Studio channel added.
- Decoy deny: covered by the passing image-metadata-privacy test.

## Findings
1. MEDIUM (gate): health:check regressions above. They come from the Image Studio work in ImageWorkspace; the applyOp growth and LibraryView complexity were not traced. Filed.
2. LOW: docs/MAP.md stale. Filed in the same task.

## Not done
- qa:ui pr matrix and the nightly theme matrix were not run in this session.
- I did not regenerate the MAP or touch source myself, because the task Owns only this report.

## Follow-up
planning/queue/1400z2a-FIX-QA-1.7.2-health-map.md. Re-run the gate after it lands, before PREP-1.7.2.

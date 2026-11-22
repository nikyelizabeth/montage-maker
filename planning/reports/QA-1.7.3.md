# QA-1.7.3 (Image for creators)

Agent: Claude
Result: partial (1 HIGH open from REVIEW-1.7.3, health:check regression; FIX tasks queued)

## Results (real output, 2026-11-22)
| Check | Result |
|---|---|
| `npm run typecheck` | pass (tsc --noEmit, no output) |
| `npm test` | `ℹ tests 6947 / pass 6935 / fail 0 / cancelled 0 / skipped 12` |
| `npm run build` | pass (electron-vite: main, preload, renderer built) |
| `npm run docs:map:check` | FAIL "docs/MAP.md is stale"; fixed by `npm run docs:map` (Generated docs/MAP.md, 2967 files); committed |
| `npm run health:check` | FAIL: `NEW high-complexity function: ImageWorkspace.tsx::ImageWorkspace#1 = 58 (threshold 40)`; duplication 0.93% vs 0.77% baseline. -> FIX-health-ImageWorkspace (1500z2b) |
| `npm run audit:release` | pass: no high/critical production advisories (1 low, katex, deferred to 5225) |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 failing (warn-only profile) |
| `npm run journeys` | J1 stages 1,2,3,4,8 pass (5/5 possible); Music Video reference 58/58 checks passed |
| build:native / test:native | not run: no native files touched by 1.7.3 |
| qa:ui, design:check, image harness checks | not run this session (untested) |

## Open critical/high
- HIGH (REVIEW-1.7.3): renderer-supplied `dest` for image merge/thumbnail/social-export/social-open is not bound to a save dialog; thumbnail lacks `isProtectedPath(dest)`. Not fixed in this QA run -> FIX-REVIEW-1.7.3-dest (1500z2a). Note: `FIX-REVIEW-1.7.3-ml` listed in Depends does not exist as a task/file.
- Health regression above (serious per the gate).

## Confirmations
- Protected/encryption suites ran inside the full `npm test`; none quarantined (0 fail, 12 skipped are pre-existing; I did not audit what they are).
- Not independently verified by me this session: no second image pipeline, no GPL/Lensfun, no brand logos, nothing in exposed-commands.json, decoy deny. REVIEW-1.7.3 covers these; QA-1.7.3b should re-check.
- No flaky (fail-then-pass) tests seen; FLAKY.md unchanged.

## Deviation
I wrote `planning/queue/1500z2a-FIX-REVIEW-1.7.3-dest.md`; the Write tool reported it already existed (untracked, no git history), so I overwrote an earlier version I had not read. Intent (close the HIGH) is the same; manager should compare if another copy exists.

## Follow-ups
1500z2a FIX dest, 1500z2b FIX health, 1500z2c QA-1.7.3b (re-run). PREP-1.7.3 depends on QA-1.7.3 and the dest fix.

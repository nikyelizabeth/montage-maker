# QA-1.6.23 (Capture engine core)

Agent: claude
Result: partial (no critical/high capture, recording-safety or privacy finding; `health:check` gate fails on 2 new complexity regressions outside capture; fix queued as 1000a21-FIX-QA-1.6.23-health)

Entry note: `git status` was not clean (docs/FLAKY.md, HEALTH.md, planning shots etc. modified by earlier runs); none committed here except this report/log.

## Commands (real output)
| Check | Result |
|---|---|
| `npm run typecheck` | clean (tsc --noEmit, no output) |
| `npm test` | tests 6624, pass 6613, fail 0, cancelled 0, skipped 11 |
| `npm run build` | electron-vite main, preload, renderer all built OK (2 INEFFECTIVE_DYNAMIC_IMPORT warnings, pre-existing) |
| `npm run audit:release` | OK: no high/critical production advisories (1 low, katex, deferred to 5225); no npm ffmpeg in packaged tree |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing (warn-only profile) |
| `npm run health:check` | FAILED: `FAIL NEW high-complexity function: src/shared/documents/ops.ts::applyDocumentOp#1 = 139 (threshold 40)` and `FAIL NEW high-complexity function: src/renderer/src/components/documents/DocumentsWorkspace.tsx::DocumentsWorkspace#1 = 40 (threshold 40)`; cycles 11 (baseline 11), boundary violations 2 (baseline 2), duplication 0.9% (baseline 0.77%) |
| Harness `capture-profiles-themes.mjs` (via hw.ps1) | ALL PASS 12 (profiles notice "Recording has not started", light + high contrast at 100% and 150%) |

## Findings
- MEDIUM (gate): health:check fails. Cause is the documents work (DOC-chord/DOC-graph, lane B merge), not capture code. Follow-up 1000a21-FIX-QA-1.6.23-health queued (refactor only, baseline not updated). Must be green before prep-1.6.23.
- Capture recording-safety and protected-capture tests are part of the 6613 green; none quarantined, no flakes seen (full suite ran once, no rerun-pass), so docs/FLAKY.md untouched.
- REVIEW-1.6.23 left two MEDIUM items deferred (see its report; queue file 1000a20-FIX-REVIEW-1.6.23-capture-guard still queued). Not re-assessed here.

## Untested / not run
- `build:native` / `test:native`: not run, native not touched in this release's capture work as far as the review shows.
- `qa:ui` PR matrix: not run (about 14 min background run; Capture UI beyond the profiles harness not re-shot here). Label: untested.
- Capture indicator / scheduled-capture harness and owner-present hardware matrix (CAP-HW-owner): untested, held.
- Patent/distribution checklist: noted, no public publish.

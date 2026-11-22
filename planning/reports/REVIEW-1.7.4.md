# REVIEW-1.7.4 — Stabilization independent review

Agent: Claude
Result: done
Range reviewed: `6df284307` (PREP-1.7.3) .. `07d8603fe` (HEAD, develop)

## Verdict
**0 critical, 0 high, 0 medium, 1 low.** No FIX task needed. QA-1.7.4 may proceed.

## Scope check (acceptance)
| Check | Result | Evidence |
|---|---|---|
| No new features | PASS | Source diff is 13 files: refactor-only splits (renderBatch, audioProtocol.requiredVersion, library.applyOp, JobsPanel, SplitView) plus 3 small polish items (Live template hint into `?` popover and "Authorized · placeholder" badge; Documents strip label; FX "Note value" inactive while sync off + High-contrast opacity). |
| SW-4 / SW-6 (90-DEFERRED) not built | PASS | No STAB report or source diff mentions them; no new modules, only edits to existing files. |
| No new deps / data formats / network | PASS | `git diff --stat` on package.json, package-lock.json, scripts, native, .github, docs/automation, preload, keyring.ts, projectFile.ts, ipcGuard.ts: empty. |
| No baseline mass-refresh | PASS | `test/ui` untouched in range. |
| No quarantine of protected/security/recovery tests | PASS | `docs/FLAKY.md` diff only adds harness-hardening notes to existing rows (fresh.mjs settle/retry, j1 take retry, assertion diagnostics); every row stays "Not quarantined", assertions unchanged. One new test added (documentPdf posture), none removed or skipped. |
| exposed-commands.json / decoy channels | PASS | No change under docs/automation. |
| Runner proposal is proposal-only | PASS | No change to run-agents.ps1 / release-auto.ps1 in range (outside Owns); nothing applied. |
| Plaintext protected leaks | PASS | No change to protected-media, keyring, sealing or export paths other than the behaviour-preserving renderBatch helpers (below). The PDF "no plaintext %PDF in sealed file" test still passes. |

## Security-first findings per file
- `src/main/render.ts`: `addStageMs` (replace vs add semantics identical to the removed inline code), `probeDirectClip` (same conditions, same laziness of `directClipOf(planAll(segTag)[0]...)`). The `mayDirect` guard is unchanged in effect; direct-path exclusions (versions, cut, j2k, layerMedia, timing, referenceOut, laneMod) are all still passed. No protected-run condition touched.
- `src/shared/audioProtocol.ts`: `requiredVersion` split into `fieldLevelVersion || requestTypeVersion || baseTypeVersion`. Rule order is preserved line for line (first-match wins), all versions are > 0 so `||` fallthrough is exact; the `msg &&` guards moved to the call site. Version negotiation is a native/service boundary, so this matched the ordering contract comment ("Order is part of the contract"). Covered by existing protocol tests.
- `src/shared/library.ts`: `moveFolderError`, `deleteFolderError`, `consolidateError`, `mergeDuplicatesInto`, `applyCollectionEdit` keep the same check order and messages; locked-area, cross-domain (`CROSS_DOMAIN`), protected-folder-delete and "different protection areas never merged" refusals are all preserved. `changed` set handling unchanged.
- `JobsPanel.tsx`, `SplitView.tsx`: pure component extraction; the `<div.job-actions>` still holds the same buttons in the same order; `last.start` in SplitTransport is only evaluated behind the original `!s.ranges.length` guards.
- Polish items: Live badge now states placeholder honestly (no overlay painting claimed). Documents strip label covered by a new test. FX `Note value` inactive keeps Tab stop and stays settable.

## Findings
| Id | Sev | Where | Finding | Action |
|---|---|---|---|---|
| L1 | low | `InsertEditor.tsx` (`const syncInactiveTip =(key: string)`) | Missing space after `=`, formatting nit left by the edit. | Left as is; fix next time the file is touched. |

## Verification (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no errors).
- `node --import ./test/ts-hooks.mjs --test test/documentPdf.test.ts test/appComplexityHelpers.test.ts test/insertEditor.test.tsx`: tests 29, pass 29, fail 0.
- `node --import ./test/ts-hooks.mjs --test test/library.test.ts test/audioProtocol.test.ts test/renderBatch.test.ts`: the run printed 20 tests, pass 20, fail 0. Only a subset of those files' output was shown (the library/protocol checks; I did not confirm `renderBatch.test.ts` separately in that output), so the render path is covered by the STAB-health-complexity-c report numbers (21 render tests, full npm test 6940 pass / 0 fail), not by this session.
- Not run here (left to QA-1.7.4): full `npm test`, `npm run build`, `health:check`, `qa:ui`, native tests, journeys.

## Deferred / notes for QA
- `renderBatch` is still over the complexity limit (STAB-health-complexity-c partial); QA must confirm `health:check` passes (no new regression) before PREP.
- Harness hardening for fresh-open and j1 stage 4 was verified by the cursor/lane-B tasks on hardware; this review did not re-run it.

## Follow-ups
None required. No FIX-REVIEW-1.7.4 file filed.

Manager: delete — none.

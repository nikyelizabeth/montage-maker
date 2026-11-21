# QA-1.6.19c

Agent: Claude
Result: done (no critical/high open; PREP-1.6.19 may run; CLAP editor flake carried as deferred risk, follow-up FIX-QA-1.6.19e)

## Checkpoint 1: suites (develop @ 3385e38b4)
| Command | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm test` | tests 6420, pass 6410, fail 0, cancelled 0, skipped 10 |
| `npm run health:check` | OK: 11 cycles (baseline 11), 2 boundary violations (2), 53 high-complexity (56), duplication 0.89% (0.77%); no new serious regression |
| `npm run test:native` (full, default concurrency) | NOT green: `clap_host_test.cpp:376` "host reports the editor shown" failed (known flake), then no output after the sandbox test; stopped by me after ~10 min |
| 3 CLAP test files alone | ran, no failure |
| same 25 files, `--test-concurrency=1`, spec reporter | tests 128, pass 126, fail 0, cancelled 0, skipped 2 |

Native gate: PASS under the manager decision of 2026-11-21 (concurrency-1 run, only a known flake in the parallel run, nothing quarantined).

## Checkpoint 2: protected-profile LUT
New `test/colourLutProtected.test.ts` (behavioural, isolated temp data): an encrypted LUT in a protected area, `ensureUserLutCube` writes plaintext only into an `mm-lut-*` staging dir, the shared cache dir stays empty, `dispose` removes file and dir. Output: `tests 1, pass 1, fail 0`. No product change needed.

## Checkpoint 3: colour parity tolerance
Recorded in docs/HANDOFF.md ("Known tolerance"). Viewed `h1-colour-parity-grade-{preview,export}.png`: interior is the same flat colour, the picture edge is 1 px apart (x=138 vs 139). That explains the max 225 (black vs colour); the 7200-pixel count (about 10 columns) is not fully explained by it, so it is "edge/resampling, unverified pixel-by-pixel". `colour-k5-inspector.mjs` has fixed themes (mirage, light, hc): gray, pink, studio, hardware are **untested**. GPU colour path untested.

## Checkpoint 4: qa-engineer (Sonnet) review
Verdict: ready for `Result: done` / PREP-1.6.19; no blockers. Carry the CLAP editor flake as an open row (survived fixes 19c and 19d); record the parallel-run stall as unexplained. Recommendations: (1) HANDOFF/FLAKY entries naming the concurrency-1 command (done in FLAKY; here); (2) run `test:native` at concurrency 1 in release script/CI; (3) watchdog so a stall names the hung test; (4) extend the LUT test to the failure path; (5) list untested themes. Manual checks for the owner/Verification log: export a protected project with an encrypted LUT and confirm no `mm-lut-*` left in %TEMP%; one LUT preview-vs-export visual compare; CLAP editor with a real plugin.

## Not done / follow-ups
- FIX-QA-1.6.19e queued (planning/queue/0600z2cc-...): ack diagnostics, stall watchdog. Recommendations 2 and 4 are not queued (release script is runner-owned; LUT failure path is a cheap later addition).
- Files changed: test/colourLutProtected.test.ts, docs/HANDOFF.md, docs/FLAKY.md, planning/queue/0600z2cc-FIX-QA-1.6.19e-..., this report.

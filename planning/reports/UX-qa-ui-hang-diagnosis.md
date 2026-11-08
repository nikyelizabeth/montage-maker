# UX-qa-ui-hang-diagnosis
Agent: Claude
Result: done (follow-up: planning/queue/3444bbbbb-UX-qa-ui-green-gate.md)

## Cause (CP1)
Not a hang. `scripts/qa-ui/run.mjs` ran the harness with `spawnSync` (3 h limit) and captured all output, and `planning/app/checks/qa-ui-harness.mjs` writes `results.json` only at its end. So the run is silent for the whole harness duration. Measured: the `smoke` matrix (2 themes, 1 size, 1 scale) takes ~4 min and writes 169 screenshots; the default `pr` matrix (3 themes x 2 sizes x 2 scales) is roughly 6x that, past the 480 s the earlier attempts waited. A stuck Electron would also have waited the full 3 h and `spawnSync` kills only the node child, not Electron.

## Change (CP2)
`scripts/qa-ui/run.mjs`: `runHarness()` (async spawn) with a hard limit per matrix (smoke 15, pr 90, nightly 240 min; `--harness-timeout=<min>`), a heartbeat line every 60 s (elapsed + screenshots so far), and `taskkill /T /F` of the whole tree on timeout; the stage then fails (high) with a message. New test `test/qaUiHarnessTimeout.test.ts`.

Test output: `node --import ./test/ts-hooks.mjs --test test/qaUiHarnessTimeout.test.ts test/ui/qaUi.test.ts` -> tests 8, pass 8, fail 0 (forced stall killed after 1.5 s, `timedOut: true`).

## Real run (CP3)
`npm run qa:ui -- --matrix=smoke --harness-timeout=8` finished in ~4 min, heartbeat lines shown, exit 1: pass 90, fail 53, untested 5. The `one-off controls` row PASSES (control scan clean incl. LockScreen/SetupWizard/HubView). Failures are real and separate: 1 design-tokens row (CommandSearch.tsx, styles.css), axe `label-content-name-mismatch` (serious) on each surface, and visual baselines out of date after the login/home restyle (home 52%, video 30%, ...). Not fixed here (outside Owns); queued as 3444bbbbb-UX-qa-ui-green-gate. Only the smoke matrix was run, not `pr`.

No background processes left.
